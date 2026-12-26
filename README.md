# LIPE Paint Manager

Aplicativo PWA em português para consulta e cadastro local de dados de colorimetria automotiva.

## Executar localmente

Sirva os arquivos pela raiz do projeto em um servidor HTTP:

```bash
python3 -m http.server 4173
```

Depois, acesse `http://localhost:4173`. A PWA oferece instalação em navegadores compatíveis e mantém o app-shell em cache para uso offline.

## Estado atual

- Interface responsiva para celular e desktop.
- Pesquisa por fabricante e modelo do veículo, ano, código original, nome da cor e fabricante do sistema de tinta.
- Busca direta e busca ampliada sem gerar dados técnicos fictícios.
- Histórico local com os 100 registros mais recentes.
- Cadastro local de fórmulas com classificação confirmada ou experimental.
- Dados técnicos dependem de fontes oficiais registradas pelo usuário.

## Confiabilidade

Nenhuma fórmula, código de fabricante ou proporção foi incluída por padrão. Um dado cadastrado como **Confirmado oficialmente** exige referência e data informadas pelo responsável técnico; o banco do aplicativo não garante validade sem verificação da fonte original.

## Sistemas de tinta preparados

PPG, Lazzuril, Wanda, Axalta, Sherwin-Williams, Sikkens e MaxiCar/MaxMeyer.