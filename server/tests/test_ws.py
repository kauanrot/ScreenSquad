import re

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

import sinalizacao.app as modulo
from sinalizacao.salas import Salas

CODIGO = re.compile(
    r"^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}$"
)


@pytest.fixture
def cliente(monkeypatch):
    monkeypatch.setattr(modulo, "salas", Salas())
    monkeypatch.setattr(modulo, "conexoes", {})
    return TestClient(modulo.app)


def criar(ws, apelido="Ana"):
    ws.send_json({"tipo": "criar", "apelido": apelido})
    return ws.receive_json()


def entrar(ws, codigo, apelido="Bia"):
    ws.send_json({"tipo": "entrar", "codigo": codigo, "apelido": apelido})
    return ws.receive_json()


def test_raiz_responde_ok(cliente):
    assert cliente.get("/").json() == {"ok": True}


def test_criar_devolve_codigo_e_id(cliente):
    with cliente.websocket_connect("/ws") as ws:
        msg = criar(ws)
        assert msg["tipo"] == "entrou"
        assert CODIGO.match(msg["codigo"])
        assert msg["id"]
        assert msg["participantes"] == []


def test_entrar_recebe_participantes_e_avisa(cliente):
    with cliente.websocket_connect("/ws") as a, cliente.websocket_connect("/ws") as b:
        ma = criar(a, "Ana")
        mb = entrar(b, ma["codigo"], "Bia")
        assert mb["tipo"] == "entrou"
        assert mb["codigo"] == ma["codigo"]
        assert mb["participantes"] == [{"id": ma["id"], "apelido": "Ana"}]
        assert a.receive_json() == {"tipo": "chegou", "id": mb["id"], "apelido": "Bia"}


def test_entrar_com_codigo_sem_hifen(cliente):
    with cliente.websocket_connect("/ws") as a, cliente.websocket_connect("/ws") as b:
        ma = criar(a)
        mb = entrar(b, ma["codigo"].lower().replace("-", ""))
        assert mb["tipo"] == "entrou"
        assert mb["codigo"] == ma["codigo"]


def test_sinal_e_repassado(cliente):
    with cliente.websocket_connect("/ws") as a, cliente.websocket_connect("/ws") as b:
        ma = criar(a)
        mb = entrar(b, ma["codigo"])
        a.receive_json()  # chegou
        a.send_json({"tipo": "sinal", "para": mb["id"], "dados": {"x": 1}})
        assert b.receive_json() == {"tipo": "sinal", "de": ma["id"], "dados": {"x": 1}}


def test_sinal_para_fora_da_sala_e_ignorado(cliente):
    with cliente.websocket_connect("/ws") as a, cliente.websocket_connect("/ws") as b:
        ma = criar(a)
        mb = entrar(b, ma["codigo"])
        a.receive_json()  # chegou
        a.send_json({"tipo": "sinal", "para": "nao-existe", "dados": {"x": 0}})
        a.send_json({"tipo": "sinal", "para": mb["id"], "dados": {"x": 2}})
        assert b.receive_json() == {"tipo": "sinal", "de": ma["id"], "dados": {"x": 2}}


def test_sinal_para_outra_sala_e_ignorado(cliente):
    with (
        cliente.websocket_connect("/ws") as a,
        cliente.websocket_connect("/ws") as b,
        cliente.websocket_connect("/ws") as c,
    ):
        ma = criar(a)
        mc = criar(c)
        mb = entrar(b, ma["codigo"])
        a.receive_json()  # chegou
        a.send_json({"tipo": "sinal", "para": mc["id"], "dados": {"x": 0}})
        a.send_json({"tipo": "sinal", "para": mb["id"], "dados": {"x": 3}})
        assert b.receive_json()["dados"] == {"x": 3}
        c.send_json({"tipo": "sinal", "para": mc["id"], "dados": {"eco": True}})
        assert c.receive_json()["dados"] == {"eco": True}


def test_codigo_invalido(cliente):
    with cliente.websocket_connect("/ws") as ws:
        assert entrar(ws, "ZZZ-ZZZ") == {"tipo": "erro", "motivo": "codigo_invalido"}
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()


def test_sala_cheia(cliente):
    with cliente.websocket_connect("/ws") as dono:
        codigo = criar(dono)["codigo"]
        outros = []
        try:
            for i in range(4):
                ws = cliente.websocket_connect("/ws").__enter__()
                outros.append(ws)
                assert entrar(ws, codigo, f"P{i}")["tipo"] == "entrou"
            with cliente.websocket_connect("/ws") as sexto:
                assert entrar(sexto, codigo) == {"tipo": "erro", "motivo": "sala_cheia"}
        finally:
            for ws in outros:
                ws.__exit__(None, None, None)


def test_apelido_vazio(cliente):
    with cliente.websocket_connect("/ws") as ws:
        assert criar(ws, "   ") == {"tipo": "erro", "motivo": "apelido_invalido"}


def test_apelido_longo_e_cortado(cliente):
    with cliente.websocket_connect("/ws") as a, cliente.websocket_connect("/ws") as b:
        ma = criar(a, "A" * 30)
        mb = entrar(b, ma["codigo"])
        assert mb["participantes"][0]["apelido"] == "A" * 20


def test_desconectar_avisa_os_outros(cliente):
    with cliente.websocket_connect("/ws") as a:
        ma = criar(a)
        with cliente.websocket_connect("/ws") as b:
            mb = entrar(b, ma["codigo"])
            a.receive_json()  # chegou
        assert a.receive_json() == {"tipo": "saiu", "id": mb["id"]}


def test_ultimo_sair_apaga_sala(cliente):
    with cliente.websocket_connect("/ws") as a:
        codigo = criar(a)["codigo"]
    with cliente.websocket_connect("/ws") as b:
        assert entrar(b, codigo) == {"tipo": "erro", "motivo": "codigo_invalido"}


def test_json_invalido_e_ignorado(cliente):
    with cliente.websocket_connect("/ws") as a, cliente.websocket_connect("/ws") as b:
        ma = criar(a)
        mb = entrar(b, ma["codigo"])
        a.receive_json()  # chegou
        a.send_text("oi")
        a.send_json({"tipo": "inventado"})
        a.send_json({"tipo": "sinal", "para": mb["id"], "dados": {"x": 4}})
        assert b.receive_json()["dados"] == {"x": 4}
