import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ReactComponent as EyeIcon } from '#/assets/eye.svg'
import { ReactComponent as EyeSlashIcon } from '#/assets/eye-slash.svg'
import { ReactComponent as PencilSimpleIcon } from '#/assets/pencil-simple.svg'
import { ReactComponent as PlusIcon } from '#/assets/plus.svg'
import { ReactComponent as TrashIcon } from '#/assets/trash.svg'
import { useEnvironments } from '#/contexts/environments'
import { cn } from '#/lib/cn'
import { RepeatableGroup } from '../RepeatableGroup'
import { Button } from '../primitives/Button'
import { Checkbox } from '../primitives/Checkbox'
import { Dialog } from '../primitives/Dialog'
import { IconButton } from '../primitives/IconButton'
import { Input } from '../primitives/Input'
import { Scrollable } from '../primitives/Scrollable'

export interface EnvironmentsDialogProps {
  open: boolean
  onClose: () => void
}

export function EnvironmentsDialog({
  open,
  onClose
}: EnvironmentsDialogProps) {
  const { t } = useTranslation()
  const {
    environments,
    activeEnvId,
    activeEnv,
    setActiveEnvId,
    createEnvironment,
    renameEnvironment,
    deleteEnvironment,
    setVariables
  } = useEnvironments()

  const [selectedEnvId, setSelectedEnvId] = useState(activeEnvId)
  const [creatingEnv, setCreatingEnv] = useState(false)
  const [newEnvName, setNewEnvName] = useState('')
  const [editingEnvId, setEditingEnvId] = useState<string | null>(null)
  const [editingEnvName, setEditingEnvName] = useState('')
  const [revealWhileEditing, setRevealWhileEditing] = useState<Set<number>>(() => new Set())
  const [varKeysByEnv, setVarKeysByEnv] = useState<Record<string, string[]>>({})

  const selectedEnv = environments.find((e) => e.id === selectedEnvId) ?? activeEnv
  const isSelectedActive = selectedEnv.id === activeEnvId

  const getVarKeys = (envId: string, length: number): string[] => {
    const existing = varKeysByEnv[envId]
    if (existing && existing.length === length) return existing
    return Array.from({ length }, (_, idx) => `${envId}-var-${idx}`)
  }
  const currentVarKeys = getVarKeys(selectedEnv.id, selectedEnv.variables.length)

  const handleReorderVariables = (orderedKeys: string[]) => {
    const idxByKey = new Map(currentVarKeys.map((k, idx) => [k, idx]))
    const nextVars = orderedKeys
      .map((k) => idxByKey.get(k))
      .filter((idx): idx is number => idx !== undefined)
      .map((idx) => selectedEnv.variables[idx]!)
    if (nextVars.length !== selectedEnv.variables.length) return
    setVarKeysByEnv((prev) => ({ ...prev, [selectedEnv.id]: orderedKeys }))
    setVariables(selectedEnv.id, nextVars)
  }

  useEffect(() => {
    if (open) {
      setSelectedEnvId(activeEnvId)
      setCreatingEnv(false)
      setNewEnvName('')
      setEditingEnvId(null)
      setEditingEnvName('')
    }
  }, [open, activeEnvId])

  const startRename = (id: string, currentName: string) => {
    setEditingEnvId(id)
    setEditingEnvName(currentName)
  }

  const commitRename = () => {
    if (!editingEnvId) return
    const trimmed = editingEnvName.trim()
    if (trimmed) {
      renameEnvironment(editingEnvId, trimmed)
    }
    setEditingEnvId(null)
    setEditingEnvName('')
  }

  const cancelRename = () => {
    setEditingEnvId(null)
    setEditingEnvName('')
  }

  const handleAddVariable = () => {
    const newIdx = selectedEnv.variables.length
    setRevealWhileEditing((prev) => {
      const next = new Set(prev)
      next.add(newIdx)
      return next
    })
    setVariables(selectedEnv.id, [
      ...selectedEnv.variables,
      { key: '', value: '', enabled: true, secret: true }
    ])
    setVarKeysByEnv((prev) => ({
      ...prev,
      [selectedEnv.id]: [...currentVarKeys, `${selectedEnv.id}-var-${Date.now().toString(36)}-${newIdx}`]
    }))
  }

  const handleUpdateVariable = (
    idx: number,
    patch: Partial<{ key: string, value: string, enabled: boolean, secret: boolean }>
  ) => {
    const next = selectedEnv.variables.map((v, i) =>
      i === idx ? { ...v, ...patch } : v)
    setVariables(selectedEnv.id, next)
  }

  const handleRemoveVariable = (idx: number) => {
    setRevealWhileEditing(new Set())
    const next = selectedEnv.variables.filter((_, i) => i !== idx)
    const nextKeys = currentVarKeys.filter((_, i) => i !== idx)
    setVarKeysByEnv((prev) => ({
      ...prev,
      [selectedEnv.id]: nextKeys.length > 0 ? nextKeys : [`${selectedEnv.id}-var-${Date.now().toString(36)}-0`]
    }))
    setVariables(selectedEnv.id, next.length > 0 ? next : [{ key: '', value: '', enabled: true, secret: true }])
  }

  const handleCreateEnv = () => {
    const name = newEnvName.trim()
    if (!name) return
    const createdId = createEnvironment(name)
    setSelectedEnvId(createdId)
    setNewEnvName('')
    setCreatingEnv(false)
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content size="wide">
          <div className="flex h-140 max-h-[82vh] flex-col sm:flex-row">
            {/* Left rail: Environments list */}
            <aside className="flex w-full shrink-0 flex-col border-b border-border bg-card sm:w-56 sm:border-r sm:border-b-0">
              <div className="flex h-13 items-center justify-between border-b border-border px-3.5">
                <Dialog.Title className="m-0 text-sm font-semibold text-foreground">
                  Environments
                </Dialog.Title>
                <IconButton
                  label="New environment"
                  size="sm"
                  onClick={() => setCreatingEnv((prev) => !prev)}
                  className="size-7"
                >
                  <PlusIcon width={14} height={14} aria-hidden="true" focusable="false" />
                </IconButton>
              </div>

              {creatingEnv
                ? (
                    <div className="border-b border-border p-2.5">
                      <div className="flex items-center gap-1.5">
                        <Input
                          value={newEnvName}
                          autoFocus
                          placeholder="e.g. Staging"
                          className="h-8 text-xs"
                          onChange={(e) => setNewEnvName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCreateEnv()
                            if (e.key === 'Escape') {
                              e.stopPropagation()
                              setCreatingEnv(false)
                              setNewEnvName('')
                            }
                          }}
                        />
                        <Button size="sm" variant="primary" onClick={handleCreateEnv}>
                          Add
                        </Button>
                      </div>
                    </div>
                  )
                : null}

              <Scrollable className="min-h-0 flex-1">
                <div className="flex flex-col gap-0.5 p-2">
                  {environments.map((env) => {
                    const isActive = env.id === activeEnvId
                    const isSelected = env.id === selectedEnv.id
                    const varCount = env.variables.filter((v) => v.key.trim().length > 0).length
                    return (
                      <button
                        key={env.id}
                        type="button"
                        onClick={() => {
                          setSelectedEnvId(env.id)
                          setRevealWhileEditing(new Set())
                        }}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors',
                          isSelected
                            ? 'bg-accent-soft text-primary'
                            : 'text-muted hover:bg-hover hover:text-foreground'
                        )}
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          <span
                            className={cn(
                              'size-1.5 shrink-0 rounded-full',
                              isActive ? 'bg-primary' : 'bg-border-strong'
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{env.name}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-muted">{varCount}</span>
                      </button>
                    )
                  })}
                </div>
              </Scrollable>
            </aside>

            {/* Right pane: Selected environment variables */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-panel">
              <div className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      isSelectedActive ? 'bg-primary' : 'bg-border-strong'
                    )}
                    aria-hidden="true"
                  />
                  {editingEnvId === selectedEnv.id
                    ? (
                        <input
                          type="text"
                          value={editingEnvName}
                          autoFocus
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setEditingEnvName(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              commitRename()
                            } else if (e.key === 'Escape') {
                              e.preventDefault()
                              e.stopPropagation()
                              cancelRename()
                            }
                          }}
                          aria-label="Rename selected environment"
                          className="h-7 min-w-0 rounded-md border border-primary bg-card-elevated px-2 font-mono text-sm font-semibold text-foreground outline-none"
                        />
                      )
                    : (
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            onDoubleClick={() => startRename(selectedEnv.id, selectedEnv.name)}
                            title="Double-click to rename"
                            className="cursor-text truncate font-mono text-sm font-semibold text-foreground"
                          >
                            {selectedEnv.name}
                          </span>
                          <IconButton
                            label={`Rename ${selectedEnv.name}`}
                            size="sm"
                            onClick={() => startRename(selectedEnv.id, selectedEnv.name)}
                            className="size-6 shrink-0 text-muted hover:text-foreground"
                          >
                            <PencilSimpleIcon width={12} height={12} aria-hidden="true" focusable="false" />
                          </IconButton>
                          {isSelectedActive
                            ? (
                                <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-primary">
                                  {t('active', 'Active')}
                                </span>
                              )
                            : (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => setActiveEnvId(selectedEnv.id)}
                                >
                                  {t('use', 'Use')}
                                </Button>
                              )}
                        </div>
                      )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {environments.length > 1
                    ? (
                        <IconButton
                          label={`${t('delete', 'Delete')} ${selectedEnv.name}`}
                          size="sm"
                          onClick={() => deleteEnvironment(selectedEnv.id)}
                          className="size-7 text-muted hover:bg-danger-soft hover:text-danger"
                        >
                          <TrashIcon width={14} height={14} aria-hidden="true" focusable="false" />
                        </IconButton>
                      )
                    : null}
                  <Dialog.Close />
                </div>
              </div>

              <Scrollable className="min-h-0 flex-1">
                <div className="flex flex-col gap-3 p-4">
                  <p className="m-0 text-xs text-muted">
                    Reference variables in the Playground with
                    {' '}
                    <code className="rounded bg-secondary px-1 py-0.5 font-mono text-primary">
                      {'{{variable}}'}
                    </code>
                    . Values stay masked by default after editing.
                  </p>

                  <div className="grid grid-cols-[1rem_12rem_minmax(0,1fr)_1.75rem] items-center gap-2 px-0.5 text-[11px] font-medium text-muted">
                    <span />
                    <span>Name</span>
                    <span>Value</span>
                    <span />
                  </div>

                  <RepeatableGroup
                    count={selectedEnv.variables.length}
                    onAdd={handleAddVariable}
                    onRemove={handleRemoveVariable}
                    reorderKeys={currentVarKeys}
                    onReorder={handleReorderVariables}
                    addLabel="Add variable"
                    removeLabel="Remove variable"
                    renderRow={(idx) => {
                      const variable = selectedEnv.variables[idx]
                      if (!variable) return null
                      const isSecret = variable.secret !== false && !revealWhileEditing.has(idx)
                      return (
                        <div className="grid min-w-0 grid-cols-[1rem_12rem_minmax(0,1fr)] items-center gap-2">
                          <Checkbox.Root
                            checked={variable.enabled !== false}
                            onCheckedChange={(checked) =>
                              handleUpdateVariable(idx, { enabled: checked })}
                          >
                            <Checkbox.Control aria-label={`Enable ${variable.key || 'variable'}`}>
                              <Checkbox.Indicator />
                            </Checkbox.Control>
                          </Checkbox.Root>
                          <Input
                            value={variable.key}
                            placeholder="variableName"
                            className="h-8 min-w-0 font-mono text-xs"
                            onChange={(e) =>
                              handleUpdateVariable(idx, { key: e.target.value })}
                          />
                          <div className="relative flex min-w-0 items-center">
                            <Input
                              type={isSecret ? 'password' : 'text'}
                              value={variable.value}
                              placeholder="Enter value"
                              className="h-8 min-w-0 pr-8 font-mono text-xs"
                              onFocus={() => {
                                if (!variable.value) {
                                  setRevealWhileEditing((prev) => {
                                    const next = new Set(prev)
                                    next.add(idx)
                                    return next
                                  })
                                }
                              }}
                              onBlur={() => {
                                if (revealWhileEditing.has(idx)) {
                                  setRevealWhileEditing((prev) => {
                                    const next = new Set(prev)
                                    next.delete(idx)
                                    return next
                                  })
                                }
                              }}
                              onChange={(e) =>
                                handleUpdateVariable(idx, { value: e.target.value })}
                            />
                            <IconButton
                              label={isSecret ? 'Show value' : 'Hide value'}
                              size="sm"
                              onClick={() => {
                                setRevealWhileEditing((prev) => {
                                  const next = new Set(prev)
                                  next.delete(idx)
                                  return next
                                })
                                handleUpdateVariable(idx, { secret: !isSecret })
                              }}
                              className="absolute right-0.5 size-7 text-muted hover:text-foreground"
                            >
                              {isSecret
                                ? <EyeIcon width={14} height={14} aria-hidden="true" focusable="false" />
                                : <EyeSlashIcon width={14} height={14} aria-hidden="true" focusable="false" />}
                            </IconButton>
                          </div>
                        </div>
                      )
                    }}
                  />
                </div>
              </Scrollable>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
