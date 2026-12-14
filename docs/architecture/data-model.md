# Modelo de dados lógico

Estado: CONSOLIDATED; DER físico: PENDING. Origem: Etapa 14, tabela de domínios.

Domínios e entidades de referência: users/user_sessions; roles/permissions/user_roles/role_permissions; suppliers/supplier_memberships/supplier_types/supplier_type_assignments; supplier_contacts; administrative_locations/supplier_locations/supplier_supply_areas; categories/products/product_requests; supplier_products; sales_modalities/supplier_product_modalities; units_of_measure; supplier_product_prices/capacities/availability_history; origin_sources/supplier_product_origins; verification_*; reports/report_evidence/investigations/report_responses/moderation_actions; audit_logs; notifications; stored_files.

UUID é identificador técnico de referência; 3FN é padrão transaccional. Atributos, cardinalidades, chaves candidatas, estados e dependências funcionais ainda devem ser fechados.
