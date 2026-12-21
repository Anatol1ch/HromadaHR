import { Component, lazy, Suspense, useState, type ComponentType, type ReactNode } from 'react'
import Alert from './Alert'
import DataState from './DataState'

class ViewBoundary extends Component<{ children: ReactNode; retry: () => void; close: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <Alert variant="error" action={<div className="employee-form-actions">
      <button type="button" className="secondary-button" onClick={this.props.close}>Закрити розділ</button>
      <button type="button" className="primary-button" onClick={this.props.retry}>Повторити</button>
    </div>}>Не вдалося відкрити розділ. Повторіть спробу або закрийте його. Якщо збій повторюється, перезапустіть застосунок.</Alert>
  }
}

/** A failed lazy import is cached by React.lazy, so each retry needs a new instance. */
export function deferredView<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  return function DeferredView({ onUnavailable, ...props }: P & { onUnavailable: () => void }) {
    const [view, setView] = useState(() => ({ Component: lazy(load), attempt: 0 }))
    const retry = () => setView(current => ({ Component: lazy(load), attempt: current.attempt + 1 }))
    const View = view.Component
    return <ViewBoundary key={view.attempt} retry={retry} close={onUnavailable}>
      <Suspense fallback={<div>
        <DataState kind="loading" compact message="Завантажуємо розділ…"/>
        <button type="button" className="secondary-button" onClick={onUnavailable}>Скасувати</button>
      </div>}>
        <View {...props as P}/>
      </Suspense>
    </ViewBoundary>
  }
}
