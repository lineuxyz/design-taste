export default function Landing() {
  return (
    <main className="font-sans bg-white">
      <section className="text-center py-24 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500">
        <span className="uppercase tracking-widest text-xs">New</span>
        <h1 className="text-6xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-violet-400 to-fuchsia-400">
          Revolutionize the way you work 🚀
        </h1>
        <p className="text-gray-400">The all-in-one platform for modern teams.</p>
        <button className="rounded-full bg-indigo-600 text-white shadow-xl hover:scale-105 transition-all outline-none">Start free</button>
      </section>
      <section className="grid md:grid-cols-3 gap-8">
        <div className="rounded-2xl shadow-xl p-8 backdrop-blur-lg bg-white/10"><span className="uppercase tracking-wider">Fast</span><h3>⚡ Speed</h3></div>
        <div className="rounded-2xl shadow-xl p-8 backdrop-blur-lg bg-white/10"><span className="uppercase tracking-wider">Safe</span><h3>🔒 Security</h3></div>
        <div className="rounded-2xl shadow-2xl p-8 backdrop-blur-lg bg-white/10"><h3>🎯 Focus</h3></div>
      </section>
      <section className="rounded-3xl rounded-2xl">
        <h2 className="text-indigo-600">Testimonials</h2>
        <img src="/a.png" className="rounded-full" />
        <p className="text-indigo-500 border-indigo-500">Loved by 50,000+ users</p>
        <button className="h-5 w-5 text-violet-500"><svg /></button>
        <div className="animate-bounce">↓</div>
      </section>
    </main>
  );
}
