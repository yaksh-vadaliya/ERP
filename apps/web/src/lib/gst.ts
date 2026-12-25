import { createContext, useContext } from 'react';

/** Whether the signed-in person's business is registered for GST. AppShell provides it. */
export const GstContext = createContext(true);
export const useGst = (): boolean => useContext(GstContext);
