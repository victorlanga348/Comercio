# Visão do sistema

Estado: APPROVED  
Origem: Etapa 13, secção 10.

Organizei a aplicação web como monólito modular com quatro camadas: `domain`, `application`, `infrastructure`, `presentation`. Separei logicamente frontend e backend e mantive persistência e serviços externos atrás de contratos. Previmos ambientes de desenvolvimento, staging e produção.
