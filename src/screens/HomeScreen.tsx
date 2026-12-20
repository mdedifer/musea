import { Navigate } from 'react-router'
import { useMuseums } from '../catalog/CatalogContext.tsx'
import { LoadError, Message } from '../ui/Message.tsx'

/** Visitors arrive at the address of their museum, from its QR code. This one only sends them there. */
export function HomeScreen() {
  const museums = useMuseums()
  if (museums.status === 'error') return <LoadError what="Musea" retry={museums.retry} />
  if (museums.status === 'loading') return <div className="opening" />
  if (museums.data.length === 1) return <Navigate to={`/${museums.data[0].id}`} replace />
  return (
    <Message title="Welcome to Musea">
      <p>Scan the QR code at the entrance of your museum to open its guide.</p>
    </Message>
  )
}
