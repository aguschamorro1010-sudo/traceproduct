# 0005. One schema for validation, types and OpenAPI

**Status:** accepted

**Context.** Forms, API and documentation tend to drift apart.

**Decision.** Define requests and responses once with Zod in `packages/contracts`. Forms and API
validate with them, TypeScript infers its types and OpenAPI is generated from them.

**Consequences.** Continuous integration fails if the committed OpenAPI file is out of date.
Business rules that need data, such as an existing material, stay in the domain and answer 422.
