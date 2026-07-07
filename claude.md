This is a Playwright TypeScript framework .Target app is Salesforce (Lightning Experience). Tests are 
data-driven from Excel, YAML, and JSON files. Execution is persona-driven 
(multiple users per test) and tag-driven (include/exclude, matching Robot's 
tag behavior). Never hardcode secrets — all secrets and credentials come 
from environment variables. Supported environments: uat, qa, preprod, 
selected via env variable. Module/suite names are discovered from the tests/ 
folder structure — do not assume a fixed module list. Preserve backward 
compatibility with existing test commands when refactoring. Prefer 
incremental changes over rewrites