package mx.adolfogu.skylanders;

import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;

/** Tokens ATLAS para las barras nativas. Conserva los insets de MainActivity. */
final class SystemBarsTheme {
    private SystemBarsTheme(){}
    static int fondo(boolean oscuro){return oscuro?0xff10111b:0xfff4f3fa;}
    static int texto(boolean oscuro){return oscuro?0xfffaf9ff:0xff1c1931;}

    @SuppressWarnings("deprecation")
    static void aplicar(Window ventana,View raiz,boolean oscuro){
        final int fondo=fondo(oscuro);
        raiz.setBackgroundColor(fondo);
        if(Build.VERSION.SDK_INT>=30){
            // API 35+ impone transparencia de la barra de estado. El fondo de
            // la raiz se ve en los insets existentes (tambien con gestos).
            if(Build.VERSION.SDK_INT<35)ventana.setStatusBarColor(Color.TRANSPARENT);
            ventana.setNavigationBarColor(Color.TRANSPARENT);
            // El fondo ATLAS es opaco y ya ofrece contraste para los iconos.
            ventana.setStatusBarContrastEnforced(false);
            ventana.setNavigationBarContrastEnforced(false);
            WindowInsetsController controlador=ventana.getInsetsController();
            if(controlador!=null){
                int mascara=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controlador.setSystemBarsAppearance(oscuro?0:mascara,mascara);
            }
        }else{
            // API 26-29: barras opacas sin alterar el layout tradicional.
            ventana.setStatusBarColor(fondo);
            ventana.setNavigationBarColor(fondo);
            if(Build.VERSION.SDK_INT>=29){
                ventana.setStatusBarContrastEnforced(false);
                ventana.setNavigationBarContrastEnforced(false);
            }
            View decor=ventana.getDecorView();
            int mascara=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int flags=decor.getSystemUiVisibility();
            decor.setSystemUiVisibility((flags&~mascara)|(oscuro?0:mascara));
        }
    }
}
