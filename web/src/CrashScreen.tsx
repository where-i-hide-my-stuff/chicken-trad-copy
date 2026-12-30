import { Component, ReactNode } from 'react';

// Shown instead of a blank page when a screen crashes. React only offers this as a class
export class CrashScreen extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <main role="alert" className="wrap text">
        <div>
          <h1>صار في غلط</h1>
          <p>الصفحة وقفت. حمّلها مرة تانية، والسلة بتضل محفوظة.</p>
          <button className="button" onClick={() => location.reload()}>
            حمّل الصفحة
          </button>
        </div>
      </main>
    );
  }
}
