export type RegisterUserType = {
    name: string;
    email: string;
    password: string;
    isVerified?: boolean;
    avatarUrl?: string;
}

export type LoginUserType = {
    email: string;
    password: string;
}

