export type PanelField = {
  name: string
  label: string
  multiline?: boolean
  type?: string
  value?: string
  options?: { value: string; label: string }[]
  placeholder?: string
  required?: boolean
  hint?: string
}

export type PanelAction = {
  label: string
  variant?: 'alt' | 'danger' | 'primary'
  close?: boolean
  onClick: () => unknown
}

export type Panel = {
  title: string
  description?: string
  content?: string
  lines?: string[]
  fields?: PanelField[]
  action?: string
  submit?: (values: Record<string, string>) => void | Promise<unknown>
  confirmation?: string
  actions?: PanelAction[]
  link?: { href: string; label: string }
  authForm?: {
    description: string
    emailLabel: string
    tokenLabel: string
    requestButton: string
    verifyButton: string
  }
  targetPath?: string
  from?: HTMLElement
}

export type User = {
  id: string
  email: string
  platformAdmin?: boolean
}

export type Api = typeof import('./apiClient')

export type ConnectAppBridge = {
  apiClient: Api
  navigate: (url: string) => void
  open: (panel: Panel, from?: HTMLElement) => void
  announce: (text: string) => void
  signOut: () => void
  authRequired: () => void
}
