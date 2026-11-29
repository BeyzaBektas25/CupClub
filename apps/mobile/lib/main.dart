import 'package:flutter/material.dart';

import 'screens/login_screen.dart';
import 'screens/branch_list_screen.dart';
import 'screens/home_screen.dart';
import 'services/auth_service.dart';
import 'services/api_service.dart';
import 'services/branch_storage_service.dart';

void main() {
  runApp(const CupClubApp());
}

class CupClubApp extends StatelessWidget {
  const CupClubApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'CupClub',
      theme: ThemeData(fontFamily: 'Roboto', useMaterial3: true),
      home: const StartupScreen(),
    );
  }
}

class StartupScreen extends StatefulWidget {
  const StartupScreen({super.key});

  @override
  State<StartupScreen> createState() => _StartupScreenState();
}

class _StartupScreenState extends State<StartupScreen> {
  final AuthService _authService = AuthService();
  final ApiService _apiService = ApiService();
  final BranchStorageService _branchStorage = BranchStorageService();

  static const Duration _minimumSplashDuration = Duration(milliseconds: 2500);

  late Future<Widget> _startupFuture;

  @override
  void initState() {
    super.initState();
    _startupFuture = _checkSession();
  }

  // Uygulama açıldığında oturumu ve kayıtlı şubeyi kontrol eder.
  // Açılış ekranının en az 2,5 saniye görünmesini sağlar.
  Future<Widget> _checkSession() async {
    final stopwatch = Stopwatch()..start();

    Widget destination;

    final isValid = await _authService.validateToken();

    // Geçerli bir oturum yoksa giriş ekranına git.
    if (!isValid) {
      destination = const LoginScreen();
    } else {
      // Daha önce seçilmiş şubeyi kontrol et.
      final savedBranchId = await _branchStorage.getBranchId();

      if (savedBranchId == null) {
        destination = const BranchListScreen();
      } else {
        final branchId = int.tryParse(savedBranchId);

        if (branchId == null) {
          destination = const BranchListScreen();
        } else {
          // Şubeleri API üzerinden getir.
          final branches = await _apiService.getBranches();

          // Kayıtlı şubeyi bul.
          final matchingBranches = branches.where(
            (branch) => branch.id == branchId,
          );

          if (matchingBranches.isNotEmpty) {
            destination = HomeScreen(selectedBranch: matchingBranches.first);
          } else {
            // Kayıtlı şube artık bulunamıyorsa şube seçimine git.
            destination = const BranchListScreen();
          }
        }
      }
    }

    // Kontroller 2,5 saniyeden kısa sürdüyse kalan süreyi bekle.
    final remainingDuration = _minimumSplashDuration - stopwatch.elapsed;

    if (remainingDuration > Duration.zero) {
      await Future.delayed(remainingDuration);
    }

    return destination;
  }

  // Kontrol başarısız olursa tekrar denemeyi sağlar.
  void _retry() {
    setState(() {
      _startupFuture = _checkSession();
    });
  }

  Widget _buildSplashScreen() {
    return Scaffold(
      backgroundColor: const Color(0xFFFCF5E9),
      body: SafeArea(
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Image.asset(
                'assets/images/cupclub_logo1.png',
                width: 190,
                height: 190,
                fit: BoxFit.contain,
                errorBuilder: (context, error, stackTrace) {
                  return const Icon(
                    Icons.local_cafe_rounded,
                    size: 115,
                    color: Color(0xFF7A4A2F),
                  );
                },
              ),
              const SizedBox(height: 14),
              const Text(
                'CupClub',
                style: TextStyle(
                  color: Color(0xFF7A4A2F),
                  fontSize: 30,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 0.5,
                ),
              ),
              const SizedBox(height: 5),
              const Text(
                'kahvenin en tatlı hali',
                style: TextStyle(
                  color: Color(0xFF7A4A2F),
                  fontSize: 15,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 30),
              const SizedBox(
                width: 23,
                height: 23,
                child: CircularProgressIndicator(
                  strokeWidth: 2.5,
                  color: Color(0xFF7A4A2F),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildErrorScreen() {
    return Scaffold(
      backgroundColor: const Color(0xFFFCF5E9),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.wifi_off_rounded,
                color: Color(0xFF7A4A2F),
                size: 48,
              ),
              const SizedBox(height: 16),
              const Text(
                'Bağlantı kurulamadı. Lütfen tekrar deneyin.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Color(0xFF5B3828), fontSize: 14),
              ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: _retry,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF7A4A2F),
                  foregroundColor: Colors.white,
                ),
                child: const Text('Tekrar Dene'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Widget>(
      future: _startupFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return _buildSplashScreen();
        }

        if (snapshot.hasError) {
          return _buildErrorScreen();
        }

        return snapshot.data ?? const LoginScreen();
      },
    );
  }
}
