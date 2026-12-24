"use client";

import * as React from "react";

/** Foto profil menurut nama; diisi aplikasi agar `Avatar` tidak bergantung pada sumber datanya. */
const FotoOrang = React.createContext<Readonly<Record<string, string>>>({});

export const FotoOrangProvider = FotoOrang.Provider;
export const useFotoOrang = () => React.useContext(FotoOrang);
