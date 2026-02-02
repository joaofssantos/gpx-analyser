# GPX Climb Analyzer

Aplicação para analisar arquivos GPX e detectar subidas categorizadas similares às usadas em provas de ciclismo (Tour de France). Fornece mapa interativo, gráfico de altimetria e listagem das subidas com categorias.

## Funcionalidades
- Upload de arquivo GPX
- Cálculo de distância total e ganho acumulado de elevação
- Detecção de segmentos de subida
- Categorização (4, 3, 2, 1, HC) segundo regras simplificadas
- Mapa (Leaflet) com destaque das subidas coloridas
- Gráfico de altimetria (Chart.js) com sobreposição das subidas
- Interação: hover na tabela destaca segmento no mapa e faixa no gráfico

## Critérios de Categorização (Simplificados)
Baseados na referência fornecida:
- Categoria 4: Subidas com menos de 3 km de comprimento (sem exigência mínima de % média)
- Categoria 3: 3 a 5 km de comprimento
- Categoria 2: 5 a 10 km com >= 4% de inclinação média
- Categoria 1: 10 a 20 km com >= 5% de inclinação média
- Hors Catégorie (HC): >= 10 km com inclinação média > 10%

Observação: Estes critérios foram simplificados. Em provas oficiais entram altitude, posição na etapa e outros fatores. Ajuste conforme necessidade.

## Lógica de Detecção de Subidas
1. Suaviza a elevação (janela 7) para reduzir ruído.
2. Inicia uma subida quando o gradiente imediato > 1%.
3. Continua enquanto não houver queda > 10 m sustentada (3 segmentos negativos).
4. Finaliza e registra se: comprimento >= 500 m e ganho >= 30 m.
5. Calcula distância, ganho e gradiente médio para categorização.

Parâmetros mínimos podem ser ajustados no módulo `climbing.py`.

## Instalação
```bash
cd gpx-analyzer
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

## Execução
```bash
uvicorn main:app --reload
```
Acesse: http://127.0.0.1:8000/static/index.html (ou configure servidor para servir estáticos; em desenvolvimento pode abrir o arquivo diretamente e apontar o fetch para o host da API).

### Servindo arquivos estáticos
Para simplicidade, abra `static/index.html` no navegador e edite a URL do fetch se estiver em outra porta. (Opcional: adicionar Starlette StaticFiles em uma futura melhoria.)

## Teste Rápido via Curl
```bash
curl -X POST -F "file=@samples/sample.gpx" http://127.0.0.1:8000/upload-gpx | jq
```

## Estrutura
```
climbing.py      # Lógica de detecção e categorização
main.py          # API FastAPI
static/          # Frontend (Leaflet + Chart.js)
samples/         # Arquivo GPX de exemplo
requirements.txt # Dependências
```

## Próximas Melhorias
- Servir arquivos estáticos diretamente pela API
- Exportar relatório (CSV / PDF)
- Ajustar heurísticas de detecção (p.e. tolerância de falso plateau)
- Suporte a velocidade / tempo se presente nos dados

## Legenda de Cores / Rampas
| Categoria        | Distância         | Inclinação (ref) | Cor      | Hex      |
| ---------------- | ----------------- | ---------------- | -------- | -------- |
| HC               | >15 km             | >8%              | Preto    | #000000  |
| 1                | 8–15 km            | 8–10%            | Violeta  | #7b3294  |
| 2                | 5–8 km             | 6–10%            | Vermelho | #d73027  |
| 3                | 2–4 km             | 5–8%             | Laranja  | #fc8d59  |
| 4                | 1–2 km             | 4–6%             | Amarelo  | #ffd92f  |
| Geral - longa    | >3 km (fora faixa) | <4% ou fora %    | Azul M   | #4fa3ff  |
| Geral            | <=3 km (fora cat)  | <4% ou fora %    | Azul C   | #b3e5fc  |

Observação: 'Geral - longa' e 'Geral' servem como referência para trechos que não entram em categorias oficiais mas ajudam na análise do perfil do percurso.

## Referências
- https://obicicleteiro.com/2018/11/13/entendendo-as-subidas-categorizadas/
- Documentação GPX: https://www.topografix.com/gpx.asp
- Leaflet: https://leafletjs.com
- Chart.js: https://www.chartjs.org
