import axios from 'axios';

const api = axios.create({
    timeout: 60000,
    headers: { 'Content-Type': 'application/json', 'X-AZS-Client': 'browser' },
});

export async function signOut() {
    await api.post('/api/v1/auth/logout');
    localStorage.clear();
}

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const config = error.config;
        if (!config || config.method !== 'get' || config.__isRetryRequest) {
            return Promise.reject(error);
        }

        // শুধু নেটওয়ার্ক এরর বা 502/503/504 এর ক্ষেত্রে রিট্রাই করবে
        if (
            !error.response ||
            error.response.status === 502 ||
            error.response.status === 503 ||
            error.response.status === 504
        ) {
            config.__isRetryRequest = true;
            await new Promise((resolve) => setTimeout(resolve, 1500)); // ১.৫ সেকেন্ড বিরতি দিয়ে আবার চেষ্টা করবে
            return api(config);
        }

        return Promise.reject(error);
    }
);

export default api;