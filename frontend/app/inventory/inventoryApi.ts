import axios from "axios";

type InventoryMethod = "GET" | "POST" | "PUT" | "PATCH";

export async function requestInventory<T>(
    token: string,
    path: string,
    method: InventoryMethod = "GET",
    data?: unknown
): Promise<T> {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!apiUrl) {
        throw new Error("NEXT_PUBLIC_API_URL is not configured");
    }

    try {
        const response = await axios.request<T>({
            url: `${apiUrl}${path}`,
            method,
            data,
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    } catch (error: unknown) {
        if (axios.isAxiosError<{ message?: string }>(error)) {
            throw new Error(error.response?.data?.message || error.message || "Inventory request failed");
        }
        throw error;
    }
}
