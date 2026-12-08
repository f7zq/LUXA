import { Fragment } from 'react';

/* أي مقطع لاتيني جوّه جملة عربية لازم يتحاط في عنصر معزول، وإلا الترقيم حواليه ياخد اتجاه السطر:
   «?for» و«.٢٠٢٠ for three years» مش نص المستخدم، دول نتيجة bidi. المكوّن ده بيلفّ كل مقطع لاتيني
   في <bdi dir="ltr"> مع unicode-bidi: isolate، وبيستعمله أي مكان بيعرض نص مختلط. */
const LATIN = /([A-Za-z][A-Za-z0-9'’_-]*(?:(?:[ \t]*[,;:\u060C][ \t]*|[ \t]+)[A-Za-z][A-Za-z0-9'’_-]*)*)/g;

export function Latin({ children }: { children: React.ReactNode }) {
  return (
    <bdi dir="ltr" style={{ unicodeBidi: 'isolate' }}>
      {children}
    </bdi>
  );
}

export function LatinText({ text }: { text: string }) {
  const parts = text.split(LATIN);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? <Latin key={i}>{part}</Latin> : <Fragment key={i}>{part}</Fragment>,
      )}
    </>
  );
}
