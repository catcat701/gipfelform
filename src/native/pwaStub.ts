/** In der iOS-App gibt es keinen Service Worker – Updates kommen mit der App. */
export function useRegisterSW(_opts?: unknown) {
  return {
    needRefresh: [false, () => undefined] as [boolean, (v: boolean) => void],
    offlineReady: [false, () => undefined] as [boolean, (v: boolean) => void],
    updateServiceWorker: async (_reload?: boolean) => undefined,
  };
}
