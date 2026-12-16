import re

import pytest

from sinalizacao.salas import (
    LIMITE,
    CodigoInvalido,
    SalaCheia,
    Salas,
    gerar_codigo,
    normalizar_codigo,
)

CODIGO = re.compile(
    r"^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}$"
)


def test_gerar_codigo_formato():
    for _ in range(200):
        assert CODIGO.match(gerar_codigo())


def test_normalizar_codigo():
    assert normalizar_codigo("k7p2qx") == "K7P-2QX"
    assert normalizar_codigo(" K7P 2QX ") == "K7P-2QX"
    assert normalizar_codigo("k7p-2qx") == "K7P-2QX"


def test_criar_e_entrar():
    salas = Salas()
    codigo = salas.criar()
    assert CODIGO.match(codigo)
    assert salas.entrar(codigo, "a", "Ana") == []
    assert salas.entrar(codigo, "b", "Bia") == [{"id": "a", "apelido": "Ana"}]


def test_entrar_com_codigo_minusculo():
    salas = Salas()
    codigo = salas.criar()
    salas.entrar(codigo, "a", "Ana")
    anteriores = salas.entrar(codigo.lower().replace("-", ""), "b", "Bia")
    assert anteriores == [{"id": "a", "apelido": "Ana"}]
    assert len(salas.participantes(codigo)) == 2


def test_codigo_invalido():
    salas = Salas()
    with pytest.raises(CodigoInvalido):
        salas.entrar("ZZZ-ZZZ", "a", "Ana")


def test_sala_cheia():
    salas = Salas()
    codigo = salas.criar()
    for i in range(LIMITE):
        salas.entrar(codigo, f"p{i}", f"Pessoa {i}")
    with pytest.raises(SalaCheia):
        salas.entrar(codigo, "extra", "Extra")
    assert len(salas.participantes(codigo)) == 5


def test_ultimo_sair_apaga_sala():
    salas = Salas()
    codigo = salas.criar()
    salas.entrar(codigo, "a", "Ana")
    salas.entrar(codigo, "b", "Bia")
    salas.sair(codigo, "a")
    salas.sair(codigo, "b")
    assert salas.existe(codigo) is False
    with pytest.raises(CodigoInvalido):
        salas.entrar(codigo, "c", "Caio")


def test_sair_de_um_mantem_sala():
    salas = Salas()
    codigo = salas.criar()
    salas.entrar(codigo, "a", "Ana")
    salas.entrar(codigo, "b", "Bia")
    salas.sair(codigo, "a")
    assert salas.existe(codigo) is True
    assert salas.participantes(codigo) == [{"id": "b", "apelido": "Bia"}]


def test_codigos_unicos():
    salas = Salas()
    codigos = {salas.criar() for _ in range(100)}
    assert len(codigos) == 100
