# Onfly AI Opportunity Mapper

App de mapeamento de oportunidades de IA para times da Onfly.

## Como rodar localmente

```bash
npm install
cp .env.example .env.local
# Edite .env.local e adicione sua ANTHROPIC_API_KEY
npm run dev
```

Acesse: http://localhost:3000

## Como fazer deploy no Vercel

### 1. Suba o código para o GitHub
```bash
git init
git add .
git commit -m "initial commit"
git remote add origin https://github.com/seu-usuario/onfly-mapper.git
git push -u origin main
```

### 2. Importe no Vercel
- Acesse https://vercel.com
- Clique em "Add New Project"
- Selecione o repositório do GitHub
- Clique em "Deploy"

### 3. Configure a variável de ambiente
- No painel do projeto no Vercel, vá em **Settings → Environment Variables**
- Adicione:
  - **Name:** `ANTHROPIC_API_KEY`
  - **Value:** `sk-ant-sua-chave-aqui`
- Clique em **Save**
- Vá em **Deployments** e faça um **Redeploy**

### 4. Compartilhe o link
O Vercel gera um link público como:
`https://onfly-mapper.vercel.app`

Qualquer pessoa com o link consegue acessar sem precisar de conta Claude.

## Estrutura do projeto

```
onfly-mapper/
├── pages/
│   ├── api/
│   │   └── chat.js        ← Proxy para Anthropic (API key fica aqui, segura)
│   └── index.js           ← Página principal
├── components/
│   └── OnflyMapper.js     ← Interface do chat
├── .env.example           ← Modelo do arquivo de variáveis
├── .gitignore             ← Protege o .env.local
└── package.json
```

## Segurança

A API key **nunca é exposta no browser**. Todas as chamadas à Anthropic passam pela rota `/api/chat` no servidor do Vercel.
