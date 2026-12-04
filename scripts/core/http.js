/* Compatibilidade: módulos antigos importam httpClient daqui. */
import { apiClient } from "./api-client.js";
export const httpClient = apiClient;
export default apiClient;
