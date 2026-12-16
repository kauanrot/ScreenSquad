// som-programa.exe <pid>
// Captura so o som de um programa (e dos processos filhos dele), pela
// captura de som por processo do Windows (Windows 10 build 20348 / Windows 11).
// Escreve no stdout o som cru: float 32 bits, 48000 Hz, estereo, intercalado.
// Escreve "ok" no stderr quando a captura comeca. Para quando o stdin fecha
// (o app fechou ou desligou a captura).
// Saida: 1 argumento errado, 2 Windows sem suporte, 3 erro ao preparar, 4 erro na captura.

#include <windows.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <audioclientactivationparams.h>
#include <wrl/implements.h>
#include <cstdio>
#include <cstdlib>

#pragma comment(lib, "ole32.lib")
#pragma comment(lib, "mmdevapi.lib")

using Microsoft::WRL::ClassicCom;
using Microsoft::WRL::ComPtr;
using Microsoft::WRL::FtmBase;
using Microsoft::WRL::Make;
using Microsoft::WRL::RuntimeClass;
using Microsoft::WRL::RuntimeClassFlags;

// Recebe o resultado de ActivateAudioInterfaceAsync
class Ativacao : public RuntimeClass<RuntimeClassFlags<ClassicCom>, FtmBase, IActivateAudioInterfaceCompletionHandler> {
 public:
  HANDLE pronto = CreateEventW(nullptr, TRUE, FALSE, nullptr);
  HRESULT resultado = E_FAIL;
  ComPtr<IAudioClient> cliente;

  STDMETHOD(ActivateCompleted)(IActivateAudioInterfaceAsyncOperation* operacao) override {
    HRESULT hrAtivacao = E_FAIL;
    ComPtr<IUnknown> interfaceAtivada;
    resultado = operacao->GetActivateResult(&hrAtivacao, &interfaceAtivada);
    if (SUCCEEDED(resultado)) resultado = hrAtivacao;
    if (SUCCEEDED(resultado)) resultado = interfaceAtivada.As(&cliente);
    SetEvent(pronto);
    return S_OK;
  }
};

static volatile LONG parar = 0;

// O app fecha o stdin para desligar (ou o app morreu): para a captura
static DWORD WINAPI vigiarStdin(void*) {
  char lixo[64];
  DWORD lidos;
  while (ReadFile(GetStdHandle(STD_INPUT_HANDLE), lixo, sizeof(lixo), &lidos, nullptr) && lidos > 0) {
  }
  InterlockedExchange(&parar, 1);
  return 0;
}

static bool escrever(HANDLE saida, const void* dados, DWORD tamanho) {
  const BYTE* p = static_cast<const BYTE*>(dados);
  while (tamanho > 0) {
    DWORD escritos = 0;
    if (!WriteFile(saida, p, tamanho, &escritos, nullptr) || escritos == 0) return false;
    p += escritos;
    tamanho -= escritos;
  }
  return true;
}

int wmain(int argc, wchar_t** argv) {
  if (argc != 2) return 1;
  wchar_t* fim = nullptr;
  const DWORD pid = wcstoul(argv[1], &fim, 10);
  if (pid == 0 || *fim != L'\0') return 1;

  if (FAILED(CoInitializeEx(nullptr, COINIT_MULTITHREADED))) return 3;

  AUDIOCLIENT_ACTIVATION_PARAMS parametros = {};
  parametros.ActivationType = AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK;
  parametros.ProcessLoopbackParams.TargetProcessId = pid;
  parametros.ProcessLoopbackParams.ProcessLoopbackMode = PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE;
  PROPVARIANT propriedade = {};
  propriedade.vt = VT_BLOB;
  propriedade.blob.cbSize = sizeof(parametros);
  propriedade.blob.pBlobData = reinterpret_cast<BYTE*>(&parametros);

  ComPtr<Ativacao> ativacao = Make<Ativacao>();
  ComPtr<IActivateAudioInterfaceAsyncOperation> operacao;
  HRESULT hr = ActivateAudioInterfaceAsync(VIRTUAL_AUDIO_DEVICE_PROCESS_LOOPBACK, __uuidof(IAudioClient), &propriedade,
                                           ativacao.Get(), &operacao);
  if (FAILED(hr) || WaitForSingleObject(ativacao->pronto, 5000) != WAIT_OBJECT_0 || FAILED(ativacao->resultado)) return 2;
  IAudioClient* cliente = ativacao->cliente.Get();

  WAVEFORMATEX formato = {};
  formato.wFormatTag = WAVE_FORMAT_IEEE_FLOAT;
  formato.nChannels = 2;
  formato.nSamplesPerSec = 48000;
  formato.wBitsPerSample = 32;
  formato.nBlockAlign = formato.nChannels * formato.wBitsPerSample / 8;
  formato.nAvgBytesPerSec = formato.nSamplesPerSec * formato.nBlockAlign;

  HANDLE temDados = CreateEventW(nullptr, FALSE, FALSE, nullptr);
  ComPtr<IAudioCaptureClient> captura;
  hr = cliente->Initialize(AUDCLNT_SHAREMODE_SHARED,
                           AUDCLNT_STREAMFLAGS_LOOPBACK | AUDCLNT_STREAMFLAGS_EVENTCALLBACK | AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM,
                           200000 /* 20 ms */, 0, &formato, nullptr);
  if (SUCCEEDED(hr)) hr = cliente->SetEventHandle(temDados);
  if (SUCCEEDED(hr)) hr = cliente->GetService(IID_PPV_ARGS(&captura));
  if (SUCCEEDED(hr)) hr = cliente->Start();
  if (FAILED(hr)) return 3;

  CreateThread(nullptr, 0, vigiarStdin, nullptr, 0, nullptr);
  fputs("ok\n", stderr);
  fflush(stderr);

  HANDLE saida = GetStdHandle(STD_OUTPUT_HANDLE);
  static BYTE silencio[48000 * 8];
  int codigo = 0;
  while (!parar) {
    if (WaitForSingleObject(temDados, 100) != WAIT_OBJECT_0) continue;
    UINT32 tamanhoPacote = 0;
    while (!parar && SUCCEEDED(hr = captura->GetNextPacketSize(&tamanhoPacote)) && tamanhoPacote > 0) {
      BYTE* dados = nullptr;
      UINT32 quadros = 0;
      DWORD marcas = 0;
      hr = captura->GetBuffer(&dados, &quadros, &marcas, nullptr, nullptr);
      if (FAILED(hr)) break;
      const DWORD bytes = quadros * formato.nBlockAlign;
      const bool mudo = (marcas & AUDCLNT_BUFFERFLAGS_SILENT) != 0;
      const bool escreveu = escrever(saida, mudo && bytes <= sizeof(silencio) ? silencio : dados, bytes);
      captura->ReleaseBuffer(quadros);
      if (!escreveu) InterlockedExchange(&parar, 1);  // o app fechou o stdout
    }
    if (FAILED(hr)) {
      codigo = 4;
      break;
    }
  }
  cliente->Stop();
  return codigo;
}
