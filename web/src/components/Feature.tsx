import { Component, Suspense, type ReactNode } from 'react';
import { say } from './Workbench';

/** A tab left open across an update may still refer to an older JS file.
 * Keep the rest of the workspace mounted. Never auto-reload over edits. */
interface Props {
  children: ReactNode;
  name: string;
  path?: string;
}

export class Feature extends Component<Props, { failed: boolean; path?: string }> {
  state = { failed: false, path: this.props.path };

  static getDerivedStateFromProps({ path }: Props, prior: { path?: string }) {
    return path !== prior.path ? { failed: false, path } : null;
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { children, name } = this.props;
    if (this.state.failed) {
      return (
        <div className="callout caution" role="alert">
          <strong>{say(`Couldn’t open ${name}.`, `${name} нээгдсэнгүй.`)}</strong>
          <p>
            {say(
              'Save your work and check that Forge Academy is running before reloading.',
              'Ажлаа хадгалаад Forge Academy ажиллаж байгаа эсэхийг шалгана уу.',
            )}
          </p>
          <button className="btn small" onClick={() => location.reload()}>
            {say('Reload', 'Дахин ачаалах')}
          </button>
        </div>
      );
    }
    return (
      <Suspense
        fallback={
          <div className="reading-load" role="status">
            <span className="spinner" />
          </div>
        }
      >
        {children}
      </Suspense>
    );
  }
}
