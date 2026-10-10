# Fluxo de atualização incremental do DNA Graph

```mermaid
flowchart TD
    A[Repositório] --> B[Detectar alterações por hash]
    B --> C{O que mudou?}

    C --> D[Reutilizar evidências e memória]
    C --> E[Reindexar AST afetada]
    C --> F[Atualizar métricas temporais]
    C --> G[Atualizar contexto declarativo]

    D --> H[Identificar camadas afetadas]
    E --> H
    F --> H
    G --> H

    H --> I[Agentes analisam mudanças e memória anterior]
    I --> J[Atualizar Markdown com evidências]
    J --> K[Validar e consolidar GraphRAG]
    K --> L[Interface atualizada]
```

## Etapas

1. **Detectar alterações:** calcular hashes e identificar arquivos novos, modificados ou removidos.
2. **Classificar o impacto:** determinar se a mudança afeta AST, histórico Git, documentação/contexto declarativo ou mais de uma dessas fontes.
3. **Reutilizar o que continua válido:** preservar evidências e memória anterior que não foram afetadas.
4. **Reindexar e recalcular:** atualizar a AST afetada e as métricas temporais pertinentes.
5. **Identificar camadas cognitivas afetadas:** propagar o impacto pelas dependências conhecidas do grafo.
6. **Atualizar a memória:** agentes analisam as novas evidências junto da memória existente e atualizam os arquivos Markdown pertinentes.
7. **Validar e consolidar:** verificar referências e evidências antes de atualizar a representação consultável no GraphRAG.
8. **Atualizar a interface:** apresentar o estado atualizado do projeto.

> Princípio: uma alteração não deve provocar a reconstrução de tudo. O sistema deve recalcular apenas o que foi afetado e preservar o contexto válido, mantendo rastreabilidade das evidências.
