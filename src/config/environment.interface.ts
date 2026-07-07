export type Environment = 'dev' | 'qa' | 'uat' | 'preprod';

export interface EnvironmentConfig {
  env: Environment;
  baseUrl: string;
}
