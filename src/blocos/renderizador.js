// Renderizador "zelos" (formato do Scratch) com uma mudança: os blocos que
// envolvem outros (objeto, antecipação, repetir...) ficam da largura do
// conteúdo de dentro (mais a margem), como os escopos do BlueJ: caixa dentro de caixa, sem
// espaço vazio à direita da linha de cima nem da de baixo.
export function registrarRenderizador(Blockly) {
  /** @type {any} */
  const Info = class extends Blockly.zelos.RenderInfo {
    computeBounds_() {
      super.computeBounds_();
      this.width = Math.max(this.width, this.widthWithChildren); // largura = a do bloco mais largo de dentro
    }
  };
  class Renderizador extends Blockly.zelos.Renderer {
    makeRenderInfo_(block) {
      return new Info(this, block);
    }
  }
  Blockly.blockRendering.register('animablocos', Renderizador);
}
