# TSP 3D Studio · App de orçamentos (celular)

App instalável (PWA): vira um ícone na tela inicial, funciona **sem internet**, gera o **PDF** do orçamento e compartilha pelo WhatsApp.
Seus dados (preços, orçamentos) ficam **só no celular**; o site publicado contém apenas o programa, sem nenhum dado seu.

## 1. Publicar (uma vez, grátis) — GitHub Pages
1. Crie uma conta em github.com e clique em **New repository**. Nome: `tsp-orcamentos`. Deixe **Public** e crie.
2. Extraia este zip no PC. No repositório, clique em **uploading an existing file** e arraste **todo o conteúdo** da pasta (incluindo a pasta `icons`). Clique em **Commit changes**.
3. Vá em **Settings > Pages**. Em *Branch* escolha `main` e `/ (root)` e salve. Em ~1 minuto o endereço aparece:
   `https://SEU-USUARIO.github.io/tsp-orcamentos/`
4. (Alternativa sem conta no GitHub: app.netlify.com/drop, arraste a pasta e crie a conta gratuita para o site não expirar.)

## 2. Instalar no celular
Abra o endereço no **Chrome do Android** > menu ⋮ > **Instalar app** (ou *Adicionar à tela inicial*). Abra uma vez com internet; depois funciona offline.

## 3. Configurar (uma vez, e sempre que mudar preços)
1. No sistema do PC: menu **Comercial > App do celular > Baixar arquivo de configuração** (`tsp3d_config_AAAA-MM-DD.txt`).
2. Mande para o celular (WhatsApp para você mesmo, Drive, cabo).
3. No app: aba **Config > Importar do sistema do PC**. Pronto: impressoras, filamentos, margem, mão de obra, formas de pagamento e catálogo de produtos ficam iguais ao PC.
   Também dá para editar tudo no próprio app (preço do kg do filamento, custo/hora da impressora, margem, etc.).

## 4. Usar no dia a dia
- **Novo**: preencha cliente e peças. Digite o **código do produto** (ex.: 1003) para preencher peso, tempo e material; dá para ajustar à mão ou orçar peça sem código. **Salvar e PDF** gera o PDF e abre o compartilhamento (WhatsApp do cliente).
- **Salvos**: veja os orçamentos, edite os em aberto, marque **Aprovado** ou **Perdido**.
- Para levar ao PC: marque os orçamentos (ou **Selecionar aprovados não enviados**) e toque em **Compartilhar p/ o PC**. Envie o arquivo `.txt` para o WhatsApp/Drive ou salve no celular.
- No sistema do PC: **Comercial > App do celular > Importar**. Os **aprovados já entram na Produção**; os demais ficam em Orçamentos Enviados. Importar o mesmo arquivo duas vezes não duplica.

## Observações
- Os orçamentos do app têm numeração própria a partir de **5001** (não conflita com a do PC). O PDF que o cliente recebe mostra esse número, e ele é mantido no PC.
- O preço enviado ao cliente é mantido exatamente como no PDF; o custo e o lucro são recalculados no PC.
- Faça o **Backup** (Config) de vez em quando: se limpar os dados do Chrome, os orçamentos que não foram enviados ao PC são perdidos.
- Para atualizar o app no futuro: troque os arquivos no GitHub e mude `VERSAO` em `sw.js` (ex.: `tsp3d-app-v2`).

## Atualização v2 (dezembro/2026)
- Novo visual "vidro" (grafite com brilho âmbar), igual ao sistema do PC, com menu inferior em cápsula.
- **Valor final por peça:** em cada peça há o campo "Valor final unitário". Se preenchido, vale no orçamento e no PDF; a diferença para o calculado vira lucro.
- **PDF:** nas Observações aparece o total de filamento (g) e o tempo total de impressão.
- Orçamentos aprovados, ao serem importados no PC, viram **ordem de produção** com o mesmo número (série 5001+).
- Para atualizar: publique os arquivos novos no mesmo lugar (GitHub Pages) e abra o app com internet uma vez; feche e abra de novo para carregar a versão nova. Seus orçamentos e configurações são mantidos.
- O cadastro de produtos continua só no sistema do PC.
