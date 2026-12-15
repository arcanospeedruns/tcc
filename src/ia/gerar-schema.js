// Gera o JSON Schema do workspace do Blockly a partir das definições dos blocos.
//
// A ideia: o vocabulário que a IA pode usar é exatamente o conjunto de blocos
// definido pelo grupo. Se um bloco novo for criado em src/blocos/definicoes.js,
// o schema (e o prompt) se atualizam sozinhos, sem editar nada aqui.
//
// Formato validado (serialização JSON do Blockly):
// { "blocks": { "languageVersion": 0, "blocks": [ <bloco>, ... ] } }
// <bloco> = { "type", "id"?, "x"?, "y"?, "fields"?, "inputs"?, "next"? }

const ID_SCHEMA = 'https://tcc-animacao/ia/workspace.schema.json';

/** Converte um argumento field_* do Blockly em JSON Schema. */
function schemaDoCampo(arg) {
  switch (arg.type) {
    case 'field_number': {
      // precision 1 => inteiro. Outras precisões não viram multipleOf
      // (ponto flutuante gera falso negativo); o Blockly arredonda ao carregar.
      const s = { type: arg.precision === 1 ? 'integer' : 'number' };
      if (typeof arg.min === 'number') s.minimum = arg.min;
      if (typeof arg.max === 'number') s.maximum = arg.max;
      return s;
    }
    case 'field_dropdown': {
      if (!Array.isArray(arg.options)) {
        // Dropdown dinâmico (função): não dá para enumerar estaticamente.
        return { type: 'string' };
      }
      return { type: 'string', enum: arg.options.map((o) => o[1]) };
    }
    case 'field_input':
    case 'field_multilinetext':
      return { type: 'string' };
    case 'field_checkbox':
      return { type: 'string', enum: ['TRUE', 'FALSE'] };
    case 'field_colour':
      return { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' };
    case 'field_angle':
      return { type: 'number' };
    default:
      return null; // field_label, field_image etc. não são serializados
  }
}

/** Junta os args de message0, message1, ... de uma definição. */
function todosOsArgs(def) {
  const args = [];
  for (let i = 0; `message${i}` in def; i++) {
    args.push(...(def[`args${i}`] ?? []));
  }
  return args;
}

const encaixaEmCima = (def) => 'previousStatement' in def;
const encaixaEmBaixo = (def) => 'nextStatement' in def;

/**
 * @param {Array<object>} definicoes array de definições no JSON do Blockly
 * @returns {object} JSON Schema (draft-07) do workspace
 */
export function gerarSchemaWorkspace(definicoes) {
  if (!Array.isArray(definicoes) || definicoes.length === 0) {
    throw new Error('gerarSchemaWorkspace: lista de definições vazia');
  }
  const defs = {};
  const tiposTopo = [];
  const tiposEncaixaveis = [];

  for (const def of definicoes) {
    const props = {
      type: { const: def.type },
      id: { type: 'string' },
      x: { type: 'number' },
      y: { type: 'number' },
    };
    const required = ['type'];

    const campos = {};
    const camposObrig = [];
    const inputs = {};
    for (const arg of todosOsArgs(def)) {
      if (arg.type === 'input_statement') {
        // Pilha de comandos dentro do bloco (ex.: corpo do "repetir").
        inputs[arg.name] = {
          type: 'object',
          properties: { block: { $ref: '#/definitions/blocoEncaixavel' } },
          required: ['block'],
          additionalProperties: false,
        };
      } else if (arg.type === 'input_value') {
        // SUPOSIÇÃO: o grupo não usa input_value hoje. Se usar, aceita
        // qualquer bloco; dá para restringir pelo "check" depois.
        inputs[arg.name] = {
          type: 'object',
          properties: { block: { $ref: '#/definitions/bloco' } },
          required: ['block'],
          additionalProperties: false,
        };
      } else {
        const s = schemaDoCampo(arg);
        if (s && arg.name) {
          campos[arg.name] = s;
          camposObrig.push(arg.name);
        }
      }
    }
    if (camposObrig.length) {
      // Exigimos todos os campos: a IA tem que ser explícita, e assim o
      // resultado não depende dos valores padrão do editor.
      props.fields = {
        type: 'object',
        properties: campos,
        required: camposObrig,
        additionalProperties: false,
      };
      required.push('fields');
    }
    if (Object.keys(inputs).length) {
      props.inputs = { type: 'object', properties: inputs, additionalProperties: false };
    }
    if (encaixaEmBaixo(def)) {
      props.next = {
        type: 'object',
        properties: { block: { $ref: '#/definitions/blocoEncaixavel' } },
        required: ['block'],
        additionalProperties: false,
      };
    }

    const nome = `bloco_${def.type}`;
    defs[nome] = {
      type: 'object',
      description: def.tooltip,
      properties: props,
      required,
      additionalProperties: false,
    };
    // Bloco que encaixa embaixo de outro (instrução) não pode ficar solto no
    // topo: o conversor para AST ignora instruções soltas, então seria uma
    // animação que "some" sem erro.
    if (encaixaEmCima(def)) tiposEncaixaveis.push(nome);
    else tiposTopo.push(nome);
  }

  const uniao = (nomes) => ({
    type: 'object',
    discriminator: { propertyName: 'type' },
    required: ['type'],
    oneOf: nomes.map((n) => ({ $ref: `#/definitions/${n}` })),
  });

  defs.blocoTopo = uniao(tiposTopo);
  defs.bloco = uniao([...tiposTopo, ...tiposEncaixaveis]);
  defs.blocoEncaixavel =
    tiposEncaixaveis.length > 0 ? uniao(tiposEncaixaveis) : { not: {} };

  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: ID_SCHEMA,
    title: 'Workspace do Blockly (blocos de animação)',
    type: 'object',
    properties: {
      blocks: {
        type: 'object',
        properties: {
          languageVersion: { const: 0 },
          blocks: { type: 'array', minItems: 1, items: { $ref: '#/definitions/blocoTopo' } },
        },
        required: ['languageVersion', 'blocks'],
        additionalProperties: false,
      },
    },
    required: ['blocks'],
    additionalProperties: false,
    definitions: defs,
  };
}

/**
 * Descrição em texto dos blocos, para o prompt. Lista campos, faixas e
 * opções de cada bloco, além de onde ele pode encaixar.
 */
export function descreverBlocos(definicoes) {
  const linhas = [];
  for (const def of definicoes) {
    const texto = [];
    for (let i = 0; `message${i}` in def; i++) texto.push(def[`message${i}`]);
    const partes = [`- ${def.type}: "${texto.join(' / ')}"`];
    if (def.tooltip) partes.push(`  ${def.tooltip}`);
    const campos = [];
    for (const arg of todosOsArgs(def)) {
      const s = schemaDoCampo(arg);
      if (arg.type === 'input_statement') {
        campos.push(`    inputs.${arg.name}: pilha de blocos dentro deste`);
      } else if (arg.type === 'input_value') {
        campos.push(`    inputs.${arg.name}: um bloco de valor`);
      } else if (s && arg.name) {
        let t = `    fields.${arg.name}: ${s.type}`;
        if (arg.type === 'field_dropdown' && Array.isArray(arg.options)) {
          // valor = rótulo, para a IA saber o que cada valor significa
          t += ` em {${arg.options.map(([rotulo, valor]) => `${valor} = ${rotulo}`).join('; ')}}`;
        } else if (s.enum) {
          t += ` em {${s.enum.join(', ')}}`;
        }
        if (s.minimum !== undefined || s.maximum !== undefined) {
          t += ` [${s.minimum ?? '-inf'}, ${s.maximum ?? '+inf'}]`;
        }
        campos.push(t);
      }
    }
    partes.push(...campos);
    const encaixe = [];
    encaixe.push(encaixaEmCima(def) ? 'encaixa embaixo de outro bloco' : 'só no topo (início de pilha)');
    if (encaixaEmBaixo(def)) encaixe.push('aceita bloco em "next"');
    partes.push(`    encaixe: ${encaixe.join('; ')}`);
    linhas.push(partes.join('\n'));
  }
  return linhas.join('\n');
}
