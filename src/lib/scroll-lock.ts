// Pengelola kunci gulir (scroll lock) halaman belakang berbasis penghitung aktif (reference-counted)
// Dipakai bersama oleh laci sidebar HP/tablet dan komponen Modal agar tidak saling menimpa

interface SavedDocumentScrollStyles {
  scrollY: number
  htmlOverflow: string
  htmlOverscrollBehavior: string
  htmlScrollBehavior: string
  bodyOverflow: string
  bodyOverscrollBehavior: string
  bodyPosition: string
  bodyTop: string
  bodyLeft: string
  bodyRight: string
  bodyWidth: string
  bodyPaddingRight: string
}

let activeLockCount = 0
let savedStyles: SavedDocumentScrollStyles | null = null

// Mengunci gulir halaman belakang dan mengembalikan fungsi pelepas yang aman dipanggil berulang kali
export function lockBodyScroll(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {}
  }

  if (activeLockCount === 0) {
    const html = document.documentElement
    const body = document.body
    const scrollY = window.scrollY || window.pageYOffset || 0
    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth)

    savedStyles = {
      scrollY,
      htmlOverflow: html.style.overflow,
      htmlOverscrollBehavior: html.style.overscrollBehavior,
      htmlScrollBehavior: html.style.scrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyOverscrollBehavior: body.style.overscrollBehavior,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyPaddingRight: body.style.paddingRight,
    }

    // Kunci dokumen & body (termasuk iOS Safari) tanpa menggeser lebar layar akibat hilangnya bilah gulir
    html.style.overflow = 'hidden'
    html.style.overscrollBehavior = 'none'
    body.style.overflow = 'hidden'
    body.style.overscrollBehavior = 'none'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'

    if (scrollbarWidth > 0) {
      const computedPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0
      body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`
    }
  }

  activeLockCount += 1
  let released = false

  return () => {
    if (released) return
    released = true

    activeLockCount = Math.max(0, activeLockCount - 1)
    if (activeLockCount > 0 || !savedStyles) {
      return
    }

    const html = document.documentElement
    const body = document.body
    const snapshot = savedStyles
    savedStyles = null

    html.style.overflow = snapshot.htmlOverflow
    html.style.overscrollBehavior = snapshot.htmlOverscrollBehavior
    html.style.scrollBehavior = 'auto'
    body.style.overflow = snapshot.bodyOverflow
    body.style.overscrollBehavior = snapshot.bodyOverscrollBehavior
    body.style.position = snapshot.bodyPosition
    body.style.top = snapshot.bodyTop
    body.style.left = snapshot.bodyLeft
    body.style.right = snapshot.bodyRight
    body.style.width = snapshot.bodyWidth
    body.style.paddingRight = snapshot.bodyPaddingRight

    window.scrollTo(0, snapshot.scrollY)
    html.style.scrollBehavior = snapshot.htmlScrollBehavior
  }
}
