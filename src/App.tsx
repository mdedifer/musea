import { createBrowserRouter, Outlet, ScrollRestoration } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { CatalogProvider } from './catalog/CatalogContext.tsx'
import { JsonCatalogRepository } from './catalog/repository.ts'
import { ArtworkScreen } from './screens/ArtworkScreen.tsx'
import { HomeScreen } from './screens/HomeScreen.tsx'
import { MuseumLayout } from './screens/MuseumLayout.tsx'
import { MuseumScreen } from './screens/MuseumScreen.tsx'
import { CrashScreen, NoPage, NoPageInMuseum } from './screens/NotFound.tsx'
import { RoomScreen } from './screens/RoomScreen.tsx'

export const catalog = new JsonCatalogRepository()

// The QR codes print these paths. The README has the closed list.
const router = createBrowserRouter([
  {
    element: (
      <>
        <Outlet />
        <ScrollRestoration />
      </>
    ),
    errorElement: <CrashScreen />,
    children: [
      { index: true, element: <HomeScreen /> },
      {
        path: ':museumId',
        element: <MuseumLayout />,
        children: [
          { index: true, element: <MuseumScreen /> },
          { path: 'room/:roomId', element: <RoomScreen /> },
          { path: 'work/:artworkId', element: <ArtworkScreen /> },
          { path: '*', element: <NoPageInMuseum /> },
        ],
      },
      { path: '*', element: <NoPage /> },
    ],
  },
])

export function App() {
  return (
    <CatalogProvider catalog={catalog}>
      <RouterProvider router={router} />
    </CatalogProvider>
  )
}
