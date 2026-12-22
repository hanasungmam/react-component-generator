import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';

interface CodeViewProps {
  code: string;
  /** 코드가 도착하는 중이면 새 줄이 보이도록 아래로 따라가고 복사를 막는다. */
  streaming?: boolean;
}

export function CodeView({ code, streaming = false }: CodeViewProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const blockRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const block = blockRef.current;
    if (streaming && block) block.scrollTop = block.scrollHeight;
  }, [code, streaming]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="code-panel">
      <div className="code-toolbar">
        <button className="btn btn--primary" onClick={handleCopy} disabled={streaming}>
          {copied ? t('code.copied') : t('code.copy')}
        </button>
      </div>
      <pre ref={blockRef} className={`code-block ${streaming ? 'code-block--streaming' : ''}`}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
