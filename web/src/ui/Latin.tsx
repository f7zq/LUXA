import { Fragment } from 'react';

/* أي مقطع لاتيني جوّه جملة عربية لازم يتحاط في عنصر معزول، وإلا الترقيم حواليه ياخد اتجاه السطر:
   «?for» و«.٢٠٢٠ for three years» مش نص المستخدم، دول نتيجة bidi. المكوّن ده بيلفّ كل مقطع لاتيني
   في <bdi dir="ltr"> مع unicode-bidi: isolate، وبيستعمله أي مكان بيعرض نص مختلط. */
const WORD = "[A-Za-z][A-Za-z0-9'’_-]*";
const ARNUM = "[\u0660-\u0669]+";
const TOKEN = `(?:${WORD}|${ARNUM})`;
/* المقطع اللاتيني بيمتد كمان للأرقام العربية الملزوقة بيه ولعلامة آخر الجملة،
   وإلا النقطة بتقعد على شمال الرقم («.٢٠٢٠») لأن الترقيم بياخد اتجاه السطر. */
const LATIN = new RegExp(`(${WORD}(?:(?:[ \\t]*[,;:\\u060C][ \\t]*|[ \\t]+)${TOKEN})*[.,!?]?)`, 'g');

export function Latin({ children }: { children: React.ReactNode }) {
  return (
    <bdi dir="ltr" className="font-en" style={{ unicodeBidi: 'isolate' }}>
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
