package mx.adolfogu.skylanders;
final class NativeCore {
    static { System.loadLibrary("skylanders_collection_manager"); }
    static native boolean iniciar(String dir, byte[] seed);
    static native byte[] solicitar(String method, String path, byte[] body);
    private NativeCore() {}
}
