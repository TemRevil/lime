/** Two digits, for counters like "03 / 15" - shared by the project page pieces. */
export const twoDigits = (n: number): string => String(n).padStart(2, "0");
