import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { useIsDark } from './useIsDark';

const extensions = [javascript()];
const basicSetup = { lineNumbers: false, foldGutter: false };

// Keep CodeMirror out of the project map and lessons without a live query.
export default function QueryEditor(props: { value: string; onChange: (value: string) => void; minHeight: string }) {
  const dark = useIsDark();
  return <CodeMirror {...props} extensions={extensions} theme={dark ? oneDark : 'light'} basicSetup={basicSetup} />;
}
