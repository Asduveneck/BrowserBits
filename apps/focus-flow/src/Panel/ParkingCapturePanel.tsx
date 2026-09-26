import { ParkingCaptureForm } from '../components/ParkingCaptureForm'
import '../App.css'

export function ParkingCapturePanel() {
  return (
    <main
      className="panel"
      onKeyDown={(event) => {
        if (event.key === 'Escape') window.close()
      }}
    >
      <div className="task-header">
        <h1 className="logo">Park it for later</h1>
      </div>
      <ParkingCaptureForm autoFocus onSaved={() => window.close()} />
      <div className="task-hints">
        <span>Enter to save · Esc to cancel</span>
      </div>
    </main>
  )
}
