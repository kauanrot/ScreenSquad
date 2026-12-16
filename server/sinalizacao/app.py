"""Servidor de sinalizacao: so apresenta os apps uns aos outros.

Nenhum video ou audio passa por aqui. Protocolo em docs/arquitetura.md.
"""

import json
import secrets

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from sinalizacao.salas import CodigoInvalido, SalaCheia, Salas, normalizar_codigo

TAMANHO_APELIDO = 20

app = FastAPI(title="ScreenSquad - sinalizacao")
salas = Salas()
conexoes: dict[str, WebSocket] = {}


@app.get("/")
def raiz() -> dict:
    return {"ok": True}


async def enviar(id: str, msg: dict) -> None:
    ws = conexoes.get(id)
    if ws is None:
        return
    try:
        await ws.send_json(msg)
    except Exception:
        # socket fechando; o finally da conexao dele limpa o resto
        pass


def limpar_apelido(texto) -> str:
    if not isinstance(texto, str):
        return ""
    return texto.strip()[:TAMANHO_APELIDO]


@app.websocket("/ws")
async def ws(websocket: WebSocket) -> None:
    await websocket.accept()
    id = secrets.token_hex(4)
    codigo = None
    try:
        while True:
            texto = await websocket.receive_text()
            try:
                msg = json.loads(texto)
            except json.JSONDecodeError:
                continue
            if not isinstance(msg, dict):
                continue
            tipo = msg.get("tipo")

            if codigo is None and tipo in ("criar", "entrar"):
                apelido = limpar_apelido(msg.get("apelido"))
                if not apelido:
                    await websocket.send_json({"tipo": "erro", "motivo": "apelido_invalido"})
                    await websocket.close()
                    return
                try:
                    alvo = salas.criar() if tipo == "criar" else str(msg.get("codigo", ""))
                    anteriores = salas.entrar(alvo, id, apelido)
                except CodigoInvalido:
                    await websocket.send_json({"tipo": "erro", "motivo": "codigo_invalido"})
                    await websocket.close()
                    return
                except SalaCheia:
                    await websocket.send_json({"tipo": "erro", "motivo": "sala_cheia"})
                    await websocket.close()
                    return
                codigo = normalizar_codigo(alvo)
                conexoes[id] = websocket
                await websocket.send_json(
                    {"tipo": "entrou", "codigo": codigo, "id": id, "participantes": anteriores}
                )
                for outro in anteriores:
                    await enviar(outro["id"], {"tipo": "chegou", "id": id, "apelido": apelido})

            elif codigo is not None and tipo == "sinal":
                para = msg.get("para")
                na_sala = any(p["id"] == para for p in salas.participantes(codigo))
                if na_sala:
                    await enviar(para, {"tipo": "sinal", "de": id, "dados": msg.get("dados")})
    except WebSocketDisconnect:
        pass
    finally:
        if codigo is not None:
            conexoes.pop(id, None)
            salas.sair(codigo, id)
            for outro in salas.participantes(codigo):
                await enviar(outro["id"], {"tipo": "saiu", "id": id})
