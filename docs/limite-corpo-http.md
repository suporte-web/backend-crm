# Limite de corpo JSON

O bootstrap aplica `configurarCorpoHttp` antes de inicializar as rotas. O parser JSON aceita até 3 MiB por requisição, em vez do padrão de 100 KiB. A configuração fica em `src/config/http-body.ts`.

Esse tamanho comporta o contrato existente de fotos de cadastro de até 1,5 MiB: a codificação base64 ocupa cerca de 2 MiB, além dos demais campos do JSON. A validação do tamanho e formato real da imagem continua em `validarFotoCadastro`; aumentar o limite de transporte não aumenta o limite permitido da foto.

O limite JSON é geral, independente de perfil. Autenticação, permissões e validação de DTOs continuam sendo aplicadas nas rotas. Os limites multipart dos interceptors de upload e o parser URL-encoded não são alterados. Requisições JSON acima de 3 MiB continuam retornando 413; JSON malformado retorna 400.

Após publicar, reinicie o backend. Nenhuma migração de banco é necessária. Se houver proxy reverso, seu limite de corpo também precisa comportar a requisição; o erro `raw-body`/`body-parser` registrado pelo Nest indica rejeição no parser da aplicação, e não no Nginx.

O log original de 311450 bytes confirma o excesso sobre os 102400 bytes anteriores, mas não identifica a rota nem o conteúdo enviado. O login do frontend envia somente e-mail e senha; se o envio grande ocorrer literalmente no login, confira a requisição que retorna 413 na aba Rede do navegador. Não registrar senhas, tokens ou corpos de requisição para investigar isso.

Testes HTTP com Nest verificam o tamanho original de 311450 bytes, JSON com base64 de 1,5 MiB e campos adicionais, rejeição acima de 3 MiB e JSON inválido. A suíte de validação de fotos confere a manutenção dos limites de imagem.
