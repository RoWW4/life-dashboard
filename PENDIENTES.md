# Pendientes

Solo lo importante que queda por decidir o hacer. **No hacerlo hasta que la dueña del panel lo pida.** Cuando se haga uno, quitarlo de aquí.

## Banco
- 04/11/2026: Wallet en pausa y Enable Banking reactivado como vía principal. Vigilar si el banco vuelve a cortar el permiso a las pocas horas (fallo conocido entre el banco y su intermediario); si pasa, reconectar a mano. Wallet se queda en pausa (decidido el 26/11/2026: seguir con Enable Banking).
- Plan B si el banco falla: importar el `.xls` o el PDF desde Ajustes → Banco.

## Coche
- «Cambiar de coche» (cuando haga falta): botón en la Ficha que guarde el coche actual en «Coches anteriores» (ficha, historial, km y conducción; solo para consultar, sin avisos) y empiece uno nuevo con su matriculación, para que ITV, pre-ITV y mantenimientos se calculen con la edad del coche nuevo. Revisar entonces el robot de Kia Connect (`scripts/kia-km.py`): elegir el coche si la cuenta tiene más de uno, o dejar de usarlo si es de otra marca.

## Supabase
- 13/12/2026: las fotos de las recetas propias (Menú) van dentro de los datos del panel, así que se repiten en cada copia automática (`ldb_state_hist`) y son la mayor parte del espacio. Idea: guardarlas en Supabase Storage (mismo proyecto, límite aparte) y que la receta guarde solo el enlace; pasar allí las fotos que ya hay. A tener en cuenta: las fotos necesitarían internet para verse y la copia diaria de Drive no las incluiría.
