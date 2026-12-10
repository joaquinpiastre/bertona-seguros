import { SubmitButton } from "@/components/panel/Cliente";
import { dato, type Row } from "@/lib/api";
import { Badge, Card, Field, Flash, PageHead, SelectField, Tabla, Td, Th } from "@/components/panel/ui";
import { alternarUsuario, crearAdmin, restablecerPassword } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { fecha } from "@/lib/format";

export default async function Equipo({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const yo = await requireAdmin();
  const { admins } = await dato<{ admins: Row[] }>("equipo");
  return (
    <>
      <PageHead title="Equipo" sub="Personas de la empresa con acceso al panel. Los usuarios «Solo sorteos» entran únicamente a la sección Sorteo." />
      <Flash sp={sp} />
      <Card>
        <div className="-m-5">
          <Tabla head={<><Th>Nombre</Th><Th>Email</Th><Th>Acceso</Th><Th>Alta</Th><Th>Estado</Th><Th>Acciones</Th></>}>
            {admins.map((a) => (
              <tr key={a.id}>
                <Td className="font-semibold">{a.nombre}{a.id === yo.id && <span className="ml-2 text-xs font-normal text-ink-soft">(vos)</span>}</Td>
                <Td>{a.email}</Td>
                <Td>{a.rol === "sorteo" ? <Badge tono="ambar">Solo sorteos</Badge> : <Badge tono="azul">Administrador</Badge>}</Td>
                <Td>{fecha(a.creado)}</Td>
                <Td>{a.activo ? <Badge tono="verde">Activo</Badge> : <Badge tono="rojo">Desactivado</Badge>}</Td>
                <Td>
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={restablecerPassword} className="flex items-center gap-2">
                      <input type="hidden" name="usuario_id" value={a.id} /><input type="hidden" name="volver" value="/admin/equipo" />
                      <input name="password" placeholder="Nueva contraseña" aria-label={`Nueva contraseña para ${a.nombre}`} className="w-40 border border-line px-2 py-1.5 text-xs" />
                      <SubmitButton variant="ghost" small>Cambiar</SubmitButton>
                    </form>
                    {a.id !== yo.id && (
                      <form action={alternarUsuario}><input type="hidden" name="usuario_id" value={a.id} /><input type="hidden" name="volver" value="/admin/equipo" /><SubmitButton variant="danger" small confirmar="¿Cambiar el estado de este usuario?">{a.activo ? "Desactivar" : "Reactivar"}</SubmitButton></form>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </Tabla>
        </div>
      </Card>
      <Card title="Agregar persona al equipo" className="mt-6">
        <form action={crearAdmin} className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" name="nombre" required />
          <Field label="Email" name="email" type="email" required />
          <Field label="Contraseña temporal" name="password" type="text" required hint="Mínimo 8 caracteres." />
          <SelectField label="Tipo de acceso" name="rol" defaultValue="admin" required
            options={[["admin", "Administrador (todo el panel)"], ["sorteo", "Solo sorteos"]]}
            hint="«Solo sorteos» entra únicamente a la sección Sorteo: no ve clientes, pólizas ni pagos." />
          <div className="sm:col-span-2"><SubmitButton variant="gold">Crear usuario</SubmitButton></div>
        </form>
      </Card>
    </>
  );
}
