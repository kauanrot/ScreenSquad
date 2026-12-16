// Compila o som-programa.exe com o compilador do Visual Studio (Build Tools com C++).
// Uso (em app/): npm run nativo
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = path.dirname(fileURLToPath(import.meta.url));
const vswhere = path.join(process.env['ProgramFiles(x86)'], 'Microsoft Visual Studio', 'Installer', 'vswhere.exe');
if (!existsSync(vswhere)) throw new Error('Precisa das Ferramentas de Build do Visual Studio com C++.');
const vs = execFileSync(vswhere, ['-latest', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationPath'], { encoding: 'utf8' }).trim();
if (!vs) throw new Error('Falta o componente de C++ nas Ferramentas de Build do Visual Studio.');
const vcvars = path.join(vs, 'VC', 'Auxiliary', 'Build', 'vcvars64.bat');
const cl = 'cl /nologo /O2 /EHsc /std:c++17 /W3 /DUNICODE /D_UNICODE som-programa.cpp /Fe:som-programa.exe /link /SUBSYSTEM:CONSOLE';
execFileSync('cmd.exe', ['/d', '/s', '/c', `"call "${vcvars}" >nul && ${cl}"`], {
  cwd: pasta,
  stdio: 'inherit',
  windowsVerbatimArguments: true,
  // o vcvars64.bat chama o vswhere sem caminho
  env: { ...process.env, PATH: `${path.dirname(vswhere)};${process.env.PATH}` },
});
rmSync(path.join(pasta, 'som-programa.obj'), { force: true });
console.log('pronto:', path.join(pasta, 'som-programa.exe'));
