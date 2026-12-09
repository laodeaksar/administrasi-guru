import { Store } from '@tanstack/react-store'

export interface ChangePasswordModalState {
  open: boolean
  openCount: number
}

// Store ringan berbasis TanStack React Store untuk membuka modal Ganti Kata Sandi dari halaman mana saja
export const changePasswordModalStore = new Store<ChangePasswordModalState>({
  open: false,
  openCount: 0,
})

// Membuka modal Ganti Kata Sandi dengan instance form baru setiap kali dipicu
export function openChangePasswordModal(): void {
  changePasswordModalStore.setState((prev) => ({
    open: true,
    openCount: prev.openCount + 1,
  }))
}

// Menutup modal Ganti Kata Sandi (mode sukarela)
export function closeChangePasswordModal(): void {
  changePasswordModalStore.setState((prev) => ({
    ...prev,
    open: false,
  }))
}
