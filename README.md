# ComfyUI Orchestrator (OpenClaw Plugin)

Plugin TypeScript MVP para orquestrar geração no ComfyUI com:
- HTTP (`/prompt`, `/history`, `/view`, `/queue`, `/api/models/*`)
- WebSocket (`/ws?clientId=...`) para progresso
- JobStore JSON em disco
- tools: `comfy.generate`, `comfy.status`, `comfy.result`, `comfy.models`, `comfy.queue`, `comfy.cancel`

## Build
```bash
npm install
npm run build
```

## Estrutura principal
- `src/index.ts`: factory/registry do plugin e tools
- `src/comfy/*`: cliente HTTP, watcher WS, builder de workflow padrão
- `src/store/job-store.ts`: persistência JSON
- `src/services/*`: serviços de geração/fila/notificação
- `docs/*`: contratos e operação
