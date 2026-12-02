export type CartLine = { variantId: string; quantity: number };
export declare function addCartLine(lines: CartLine[], variantId: string, quantity?: number): CartLine[];
export declare function setCartLineQuantity(lines: CartLine[], variantId: string, quantity: number): CartLine[];
