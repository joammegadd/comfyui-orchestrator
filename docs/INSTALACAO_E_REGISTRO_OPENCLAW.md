# Instalação e Registro — Plugin ComfyUI Orchestrator no OpenClaw

Este guia documenta como registrar o plugin e organizar skills para ficar funcional no OpenClaw.

---

## 1) Pré-requisitos
- Node e npm instalados
- Gateway OpenClaw ativo
- ComfyUI acessível (ex.: `http://comfyui:8188`)

---

## 2) Onde o plugin pode ficar
Segundo a doc do OpenClaw, plugins são carregados de:

1. `~/.openclaw/extensions`
2. `<workspace>/.openclaw/extensions`
3. caminhos extras via `plugins.load.paths`

### Recomendação para este projeto
Usar o caminho do workspace (mais fácil de versionar junto):

`/home/node/.openclaw/workspace-nick-fury/.openclaw/extensions/comfyui-orchestrator`

---

## 3) Pipeline local (build / verify / deploy)
Dentro da pasta do projeto:

```bash
cd /home/node/.openclaw/workspace-nick-fury/projects/comfyui-orchestrator
npm install
npm run build
npm run verify:extension
# deploy manual (quando desejado, sem execução automática)
npm run deploy:extension
```

## 3.1) Instalação oficial do plugin (CLI)
Após o deploy para `~/.openclaw/extensions/comfyui-orchestrator`, instalar/registrar oficialmente:

```bash
cd /home/node/.openclaw/extensions/comfyui-orchestrator
node /app/openclaw.mjs plugins install .
node /app/openclaw.mjs plugins enable comfyui-orchestrator
```

Observação importante: o install pode normalizar `plugins.entries.comfyui-orchestrator` para `{ enabled: true }`.
Nesse caso, **reaplique o bloco `config`** em seguida.

Saída esperada:
- `dist/` com runtime compilado do plugin
- `dist/extension/index.js` (bridge oficial compilada)
- no deploy manual: cópia para `~/.openclaw/extensions/comfyui-orchestrator/`

---

## 4) Registrar plugin no config do OpenClaw
Adicionar no `openclaw.json` (bloco `plugins`):

```json5
{
  plugins: {
    enabled: true,
    load: {
      paths: [
        "~/workspace-nick-fury/.openclaw/extensions"
      ]
    },
    entries: {
      "comfyui-orchestrator": {
        enabled: true,
        config: {
          baseUrl: "http://comfyui:8188",
          wsUrl: "ws://comfyui:8188/ws",
          storePath: "./runtime/comfyui-jobs.json",
          notify: {
            channel: "telegram",
            target: "2013324793",
            milestones: [0, 25, 50, 75, 100]
          }
        }
      }
    }
  }
}
```

> Importante: mudanças de config de plugin exigem restart do gateway.

---

## 5) Pasta final esperada após “registro”
Após registrado, o plugin deve existir em um caminho carregável. Runtime já preparado:

```text
/home/node/.openclaw/workspace-nick-fury/.openclaw/extensions/comfyui-orchestrator/
├─ openclaw.plugin.json
└─ index.js
```

Esse `index.js` é a bridge oficial compilada de `src/extension/index.ts` (copiada de `dist/extension/index.js`) e aponta para o runtime em `./dist/index.js`.

### Passo obrigatório de dependências runtime na pasta da extensão
Quando o plugin usar libs externas em runtime (ex.: `ws`), garanta `package.json` dentro da própria extensão e instale as deps no diretório carregado pelo OpenClaw:

```bash
cd /home/node/.openclaw/extensions/comfyui-orchestrator
npm install --omit=dev
```

Estrutura mínima recomendada no runtime da extensão:

```text
/home/node/.openclaw/extensions/comfyui-orchestrator/
├─ openclaw.plugin.json
├─ index.js
├─ dist/
├─ package.json
└─ node_modules/
```

Se preferir manter tudo dentro do projeto, você pode também apontar `plugins.load.paths` para o diretório onde o plugin está pronto para load.

---

## 6) Cadastro de skills no OpenClaw
Na doc, skills podem ser configuradas em `skills` com:
- `allowBundled`
- `load.extraDirs`
- `entries.<skillKey>`

### Exemplo de configuração
```json5
{
  skills: {
    load: {
      extraDirs: [
        "~/workspace-nick-fury/projects/comfyui-orchestrator/skills"
      ]
    },
    entries: {
      "comfy-generate": { enabled: true },
      "comfy-watch": { enabled: true },
      "comfy-health": { enabled: true }
    }
  }
}
```

### Estrutura esperada das skills
```text
projects/comfyui-orchestrator/skills/
├─ comfy-generate/SKILL.md
├─ comfy-watch/SKILL.md
└─ comfy-health/SKILL.md
```

---

## 7) Reinício e validação
1. Reiniciar gateway
2. Confirmar plugin carregado nos logs
3. Verificar se tools em snake_case aparecem no catálogo
4. Testar sequência mínima:
   - `comfy_models`
   - `comfy_generate`
   - `comfy_status`
   - `comfy_result`
5. Validar notifier por fila (queue mode):
   - ao sair de `queue_remaining=0` para `>0` => mensagem de processamento
   - ao retornar para `0` => mensagem de finalização

---

## 8) Ordem de ativação recomendada
1. Ativar plugin com `comfy.models` e `comfy.generate`
2. Ativar watcher WS (`comfy.status` em tempo real)
3. Ativar notificações Telegram
4. Habilitar skills de operação

---

## 9) Notas importantes
- Geração de imagem inicia por HTTP (`POST /prompt`), não por WS.
- WS é para progresso/eventos em tempo real.
- `skills.entries` controla ativação por chave de skill.
- `entries.<skillKey>.enabled: false` desativa skill mesmo instalada.
- No plugin carregável, as tools públicas são: `comfy_generate`, `comfy_status`, `comfy_result`, `comfy_models`, `comfy_queue`, `comfy_cancel`.

---

## 10) Referências usadas
- `/app/docs/cli/plugins.md` (install/enable/uninstall/link de plugins)
- `/app/docs/plugins/agent-tools.md` (contrato oficial `parameters + execute`)
- `/app/docs/gateway/configuration-reference.md` (seções **Skills** e **Plugins**)
- `/app/src/telegram/send.ts` (referência do envio Telegram no runtime)
- `https://docs.comfy.org/development/comfyui-server/comms_routes` (eventos do `/ws` e `status.exec_info.queue_remaining`)
