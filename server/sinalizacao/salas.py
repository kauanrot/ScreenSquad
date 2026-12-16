"""Logica das salas, sem nada de rede."""

import secrets

LIMITE = 5
ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


class CodigoInvalido(Exception):
    """Nao existe sala com esse codigo."""


class SalaCheia(Exception):
    """A sala ja tem LIMITE pessoas."""


def gerar_codigo() -> str:
    letras = "".join(secrets.choice(ALFABETO) for _ in range(6))
    return f"{letras[:3]}-{letras[3:]}"


def normalizar_codigo(texto: str) -> str:
    limpo = texto.upper().replace(" ", "").replace("-", "")
    if len(limpo) == 6:
        return f"{limpo[:3]}-{limpo[3:]}"
    return limpo


class Salas:
    def __init__(self) -> None:
        # codigo -> {id: apelido}, na ordem de chegada
        self._salas: dict[str, dict[str, str]] = {}

    def criar(self) -> str:
        codigo = gerar_codigo()
        while codigo in self._salas:
            codigo = gerar_codigo()
        self._salas[codigo] = {}
        return codigo

    def entrar(self, codigo: str, id: str, apelido: str) -> list[dict]:
        codigo = normalizar_codigo(codigo)
        sala = self._salas.get(codigo)
        if sala is None:
            raise CodigoInvalido(codigo)
        if len(sala) >= LIMITE:
            raise SalaCheia(codigo)
        anteriores = self.participantes(codigo)
        sala[id] = apelido
        return anteriores

    def sair(self, codigo: str, id: str) -> None:
        sala = self._salas.get(codigo)
        if sala is None:
            return
        sala.pop(id, None)
        if not sala:
            del self._salas[codigo]

    def participantes(self, codigo: str) -> list[dict]:
        sala = self._salas.get(normalizar_codigo(codigo), {})
        return [{"id": id, "apelido": apelido} for id, apelido in sala.items()]

    def existe(self, codigo: str) -> bool:
        return normalizar_codigo(codigo) in self._salas
