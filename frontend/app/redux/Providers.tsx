"use client";

import { Provider } from "react-redux";
import { persistor, store } from "@/app/redux/store";
import { PersistGate } from "redux-persist/integration/react";
import { LocaleProvider } from "@/app/store/locale/LocaleContext";

export default function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Provider store={store}>
    <PersistGate
      loading={null}
      persistor={persistor}
    >
      <LocaleProvider>{children}</LocaleProvider>
    </PersistGate>
  </Provider>;
}