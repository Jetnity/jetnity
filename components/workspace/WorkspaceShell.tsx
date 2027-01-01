'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRight, Compass, Globe2, Heart, LogIn, PanelLeftClose, PanelLeftOpen, Plus, Luggage, UsersRound, X } from 'lucide-react'
import GastCreateLink from '@/components/trips/GastCreateLink'
import KopfLeiste from '@/components/layout/KopfLeiste'
import SkipToContentLink from '@/components/layout/SkipToContentLink'
import BackToTop from '@/components/layout/BackToTop'
import useSitzungsstand from '@/components/layout/useSitzungsstand'
import { accountNavigationAktiv } from '@/lib/account/navigation'
import DarstellungWahl from './DarstellungWahl'
import { WorkspaceContext } from './WorkspaceContext'
import useWorkspaceTheme from './useWorkspaceTheme'
import './workspace.css'
import './workspace-surfaces.css'
import './workspace-niveau.css'
import './reise-stil.css'
import './reise-rahmen.css'
import './reise-ablauf.css'

const PERSONAL = [
  { label: 'Meine Reisen', href: '/reisen', icon: Luggage, konto: false },
  { label: 'Merkliste', href: '/account/merkliste', icon: Heart, konto: true },
  { label: 'Meine Welt', href: '/account/welt', icon: Globe2, konto: true },
  { label: 'Reisende', href: '/account/travellers', icon: UsersRound, konto: true },
] as const

const FOCUSABLE = 'a[href], button:not(:disabled), summary, [tabindex="0"]'

export default function WorkspaceShell({ children, contentId = 'workspace-content' }: {
  children: ReactNode
  contentId?: string
}) {
  const pathname = usePathname()
  const gast = useSitzungsstand() === 'gast'
  const { theme, setTheme } = useWorkspaceTheme()
  const [hovered, setHovered] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [touchOpen, setTouchOpen] = useState(false)
  const expanded = hovered || keyboardOpen || touchOpen
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuPath, setMenuPath] = useState(pathname)
  // The drawer belongs to its route. Browser Back/Forward must release the page.
  if (menuPath !== pathname) {
    setMenuPath(pathname)
    setMobileOpen(false)
    setKeyboardOpen(false)
    setTouchOpen(false)
  }
  const [navigation, setNavigation] = useState<HTMLElement | null>(null)
  const [mobile, setMobile] = useState<HTMLElement | null>(null)
  const [actions, setActions] = useState<HTMLElement | null>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLButtonElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const restoreMenuFocus = useRef(true)
  const closeNavigation = useCallback(() => setMobileOpen(false), [])
  const finishNavigation = useCallback(() => {
    // A selected destination owns focus; only dismissal returns to the trigger.
    restoreMenuFocus.current = false
    setMobileOpen(false)
    setTouchOpen(false)
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(min-width: 64rem)')
    const changed = () => {
      if (media.matches) setMobileOpen(false)
      setHovered(false)
      setKeyboardOpen(false)
      setTouchOpen(false)
    }
    media.addEventListener('change', changed)
    return () => media.removeEventListener('change', changed)
  }, [])

  useEffect(() => {
    if (!touchOpen) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !sidebarRef.current?.contains(event.target)) setTouchOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [touchOpen])

  useEffect(() => {
    if (!mobileOpen) return
    const before = document.body.style.overflow
    const trigger = menuRef.current
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = before
      if (restoreMenuFocus.current && window.location.pathname === pathname && trigger?.getClientRects().length) trigger.focus({ preventScroll: true })
    }
  }, [mobileOpen, pathname])

  useEffect(() => {
    const sidebar = sidebarRef.current
    if (!sidebar) return
    // Trip links arrive through portals: native events follow their DOM parent,
    // while React's synthetic propagation follows the portal's component tree.
    const mouseHover = window.matchMedia('(hover: hover) and (pointer: fine)')
    let lastMouse: { x: number; y: number } | undefined
    let mouseParked = false
    const hover = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !mouseHover.matches) return
      // Scrolling the rail under a stationary pointer can send a fresh pointerenter.
      if (mouseParked && lastMouse?.x === event.screenX && lastMouse.y === event.screenY) return
      mouseParked = false
      lastMouse = { x: event.screenX, y: event.screenY }
      setHovered(true)
    }
    const leave = () => setHovered(false)
    // A click can move focus directly to the page. Observe Tab there as well.
    const tab = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        mouseParked = true
        setHovered(false)
      }
    }
    const pointer = (event: PointerEvent) => {
      mouseParked = false
      hover(event)
      setKeyboardOpen(false)
    }
    // Nach einem Mausklick bleibt die Leiste zu, bis sich der Zeiger bewegt.
    // Sonst liegt die aufgeklappte Leiste über dem Inhalt daneben, etwa «Ganze Route».
    const klick = (event: MouseEvent) => {
      if (!mouseHover.matches || event.button !== 0) return
      mouseParked = true
      lastMouse = { x: event.screenX, y: event.screenY }
      setHovered(false)
    }
    const focus = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) setKeyboardOpen(true)
    }
    const blur = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node) || !sidebar.contains(event.relatedTarget)) setKeyboardOpen(false)
    }
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        mouseParked = true
        setHovered(false)
        setKeyboardOpen(false)
        setTouchOpen(false)
        if (mobileOpen) closeNavigation()
        return
      }
      if (!mobileOpen || event.key !== 'Tab') return
      const items = [...sidebar.querySelectorAll<HTMLElement>(FOCUSABLE)]
        .filter((el) => el.getClientRects().length > 0)
      const first = items[0]; const last = items.at(-1)
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', tab, true)
    sidebar.addEventListener('pointerenter', hover)
    sidebar.addEventListener('pointermove', hover)
    sidebar.addEventListener('pointerleave', leave)
    sidebar.addEventListener('pointerdown', pointer)
    sidebar.addEventListener('click', klick)
    sidebar.addEventListener('focusin', focus)
    sidebar.addEventListener('focusout', blur)
    sidebar.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', tab, true)
      sidebar.removeEventListener('pointerenter', hover)
      sidebar.removeEventListener('pointermove', hover)
      sidebar.removeEventListener('pointerleave', leave)
      sidebar.removeEventListener('pointerdown', pointer)
      sidebar.removeEventListener('click', klick)
      sidebar.removeEventListener('focusin', focus)
      sidebar.removeEventListener('focusout', blur)
      sidebar.removeEventListener('keydown', key)
    }
  }, [mobileOpen, closeNavigation])

  useEffect(() => {
    const header = headerRef.current
    if (!header) return
    const root = document.documentElement
    const before = root.style.getPropertyValue('--jet-header-h')
    const measure = () => {
      const enlarged = parseFloat(getComputedStyle(root).fontSize) >= 24
      header.dataset.flow = String(enlarged)
      const sticky = getComputedStyle(header).position === 'sticky'
      const height = Math.ceil(header.getBoundingClientRect().height)
      root.style.setProperty('--jet-header-h', `${sticky ? height : 0}px`)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    measure()
    return () => { observer.disconnect(); root.style.setProperty('--jet-header-h', before) }
  }, [])

  const slots = useMemo(() => ({ navigation, mobile, actions, closeNavigation, finishNavigation }),
    [navigation, mobile, actions, closeNavigation, finishNavigation])

  return (
    <WorkspaceContext.Provider value={slots}>
      <div className="workspace-shell" data-workspace-theme={theme} data-collapsed={!expanded} data-menu-open={mobileOpen}>
        <div inert={mobileOpen}><SkipToContentLink targetId={contentId} /></div>
        <KopfLeiste
          variante="arbeitsbereich"
          kopfRef={headerRef}
          inert={mobileOpen}
          menue={{
            offen: mobileOpen,
            steuert: 'workspace-navigation',
            onKlick: () => { restoreMenuFocus.current = true; setMobileOpen(true) },
          }}
          menueRef={menuRef}
          aktionen={<div ref={setActions} className="workspace-header-actions" />}
        />
        {mobileOpen && <button type="button" className="workspace-backdrop" tabIndex={-1}
          aria-label="Navigation schliessen" onClick={closeNavigation} />}
        <aside ref={sidebarRef} className="workspace-sidebar" id="workspace-navigation"
          role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen ? true : undefined}
          aria-label="Workspace-Navigation">
          <div className="workspace-brand-row">
            <Link href="/" aria-label="Jetnity Startseite" className="workspace-brand" onClick={finishNavigation}>
              <Image src="/brand/jetnity-logo.png" alt="" width={384} height={128} unoptimized
                sizes="144px" className="h-[48px] w-auto object-contain" style={{ width: 'auto' }} />
            </Link>
            <button type="button" ref={closeRef} className="workspace-icon-button workspace-mobile-close"
              aria-label="Navigation schliessen" onClick={closeNavigation}><X aria-hidden="true" /></button>
          </div>
          <button type="button" className="workspace-touch-toggle workspace-icon-button"
            aria-label={touchOpen ? 'Seitenleiste schliessen' : 'Seitenleiste öffnen'} aria-expanded={expanded}
            aria-controls="workspace-navigation" onClick={() => setTouchOpen((value) => !value)}>
            {touchOpen ? <PanelLeftClose aria-hidden="true" /> : <PanelLeftOpen aria-hidden="true" />}
          </button>
          {/* Nur in einer geöffneten Reise: Die Bereiche kommen per Portal aus WorkspaceTripChrome. */}
          <section className="workspace-nav-group workspace-trip-group" aria-label="Reiseplanung">
            <p className="workspace-kicker">Diese Reise</p>
            <div ref={setNavigation} className="workspace-trip-navigation" />
          </section>
          <section className="workspace-nav-group">
            <p className="workspace-kicker">Mein Bereich</p>
            <nav aria-label="Mein Bereich">
              {PERSONAL.filter((eintrag) => !gast || !eintrag.konto).map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className="workspace-nav-link" onClick={pathname === href ? closeNavigation : finishNavigation}
                  aria-label={label} aria-current={accountNavigationAktiv(pathname, href) && !pathname.startsWith('/reisen/') ? 'page' : undefined}>
                  <Icon aria-hidden="true" /><span className="workspace-nav-label">{label}</span>
                </Link>
              ))}
              {/* Ohne Konto führen die übrigen Bereiche nur zur Anmeldung; dann steht sie hier selbst. */}
              {gast ? (
                <Link href="/login" className="workspace-nav-link" aria-label="Anmelden" onClick={finishNavigation}>
                  <LogIn aria-hidden="true" /><span className="workspace-nav-label">Anmelden</span>
                </Link>
              ) : null}
            </nav>
          </section>
          <section className="workspace-nav-group" aria-label="Neue Reise">
            <nav aria-label="Neue Reise">
              <GastCreateLink createLabel="Reise planen" className="workspace-nav-link" onClick={finishNavigation} amZielVerbergen
                fortsetzen={<><ArrowRight aria-hidden="true" /><span className="workspace-nav-label">Reise fortsetzen</span></>}>
                <Plus aria-hidden="true" /><span className="workspace-nav-label">Reise planen</span>
              </GastCreateLink>
              <Link href="/entdecken" className="workspace-nav-link" aria-label="Entdecken" onClick={finishNavigation}>
                <Compass aria-hidden="true" /><span className="workspace-nav-label">Entdecken</span>
              </Link>
            </nav>
          </section>
          <div className="workspace-sidebar-end">
            <DarstellungWahl theme={theme} onWahl={setTheme} />
          </div>
        </aside>
        <div className="workspace-page" inert={mobileOpen}>
          <div ref={setMobile} className="workspace-mobile-navigation" />
          <div id={contentId} tabIndex={-1} className="workspace-content">{children}</div>
          <footer className="workspace-credit">
            <span>© {new Date().getFullYear()} Jetnity</span>
          </footer>
          <BackToTop />
        </div>
      </div>
    </WorkspaceContext.Provider>
  )
}
