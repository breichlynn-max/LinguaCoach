// quick lil note: web app bootstrapping lives here, the place react gets mounted.
// Root React component; it delegates the visible UI to the application router.
import AppRouter from "./router/AppRouter";

function App() {
  return <AppRouter />;
}

export default App;