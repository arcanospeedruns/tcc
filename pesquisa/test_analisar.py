"""Testes da conta do SUS. Rodar: python -m unittest test_analisar.py"""
import unittest

from analisar import classificar, nota_sus


class TestSUS(unittest.TestCase):
    def test_melhor_resposta_possivel_da_100(self):
        self.assertEqual(nota_sus([5, 1] * 5), 100)

    def test_pior_resposta_possivel_da_0(self):
        self.assertEqual(nota_sus([1, 5] * 5), 0)

    def test_tudo_neutro_da_50(self):
        self.assertEqual(nota_sus([3] * 10), 50)

    def test_conta_feita_a_mao(self):
        # ímpares 4,4,3,4,3 -> 3+3+2+3+2 = 13; pares 2,1,2,1,2 -> 3+4+3+4+3 = 17; 30 x 2,5 = 75
        self.assertEqual(nota_sus([4, 2, 4, 1, 3, 2, 4, 1, 3, 2]), 75)

    def test_classificacao(self):
        self.assertEqual(classificar(90), "excelente")
        self.assertEqual(classificar(68), "ok")
        self.assertEqual(classificar(30), "ruim")


if __name__ == "__main__":
    unittest.main()
