export type CartLine = { variantId: string; quantity: number };
export declare function addCartLine(lines: CartLine[], variantId: string, quantity?: number): CartLine[];
export declare function addCartLines(lines: CartLine[], entries: Array<{ variantId: string; quantity?: number }>): CartLine[];
export declare function setCartLineQuantity(lines: CartLine[], variantId: string, quantity: number): CartLine[];
export declare function sumCartQuantity(lines: CartLine[]): number;
