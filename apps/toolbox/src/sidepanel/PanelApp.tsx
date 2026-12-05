import { useState } from 'react'
import { AppearanceSettings } from '../components/AppearanceSettings'
import { SurfaceHeader } from '../components/SurfaceHeader'
import { useCurrentPage } from '../components/useCurrentPage'
import { useTheme } from '../components/useTheme'
import { toolGroups, tools, type Tool, type ToolGroup } from './tools'

const groups = toolGroups.filter((group) => tools.some((tool) => tool.group === group))

export function PanelApp() {
  const [settings, setSettings] = useState(false)
  const { theme, changeTheme, themeError } = useTheme()
  // One owner for the active-tab state and its listeners, shared by all tools.
  const current = useCurrentPage()
  const [activeId, setActiveId] = useState(tools[0].id)
  // The tool last chosen in each group, so returning to a group restores it.
  const [lastInGroup, setLastInGroup] = useState<Partial<Record<ToolGroup, string>>>({})
  const active = tools.find((tool) => tool.id === activeId) ?? tools[0]

  function selectTool(tool: Tool) {
    setActiveId(tool.id)
    setLastInGroup((last) => ({ ...last, [tool.group]: tool.id }))
  }

  function selectGroup(group: ToolGroup) {
    const inGroup = tools.filter((tool) => tool.group === group)
    selectTool(inGroup.find((tool) => tool.id === lastInGroup[group]) ?? inGroup[0])
  }

  return (
    <main>
      <SurfaceHeader settings={settings} onToggleSettings={() => setSettings(!settings)} />
      {settings && (
        <AppearanceSettings
          theme={theme}
          changeTheme={changeTheme}
          themeError={themeError}
          onDone={() => setSettings(false)}
        />
      )}
      {/* Hidden rather than unmounted, so settings never discards tool state. */}
      <div hidden={settings}>
        <nav className="palette" aria-label="Tools">
          <div className="palette-groups" role="group" aria-label="Tool groups">
            {groups.map((group) => (
              <button
                key={group}
                className="palette-group"
                aria-pressed={group === active.group}
                onClick={() => selectGroup(group)}
              >
                {group}
              </button>
            ))}
          </div>
          <ul className="palette-tools" aria-label={`${active.group} tools`}>
            {tools
              .filter((tool) => tool.group === active.group)
              .map((tool) => (
                <li key={tool.id}>
                  <button
                    className="palette-tool"
                    aria-pressed={tool.id === active.id}
                    onClick={() => selectTool(tool)}
                  >
                    {tool.label}
                  </button>
                </li>
              ))}
          </ul>
        </nav>
        {/* Every tool stays mounted; inactive ones are hidden to keep their state. */}
        {tools.map(({ id, label, description, View }) => (
          <section key={id} hidden={id !== active.id} aria-labelledby={`tool-${id}-title`}>
            <h2 id={`tool-${id}-title`}>{label}</h2>
            <p className="description">{description}</p>
            <View current={current} />
          </section>
        ))}
      </div>
      <footer>
        <span>Small tools. Less friction.</span>
        <span>Side panel</span>
      </footer>
    </main>
  )
}
