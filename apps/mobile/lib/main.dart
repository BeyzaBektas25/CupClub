import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'screens/login_screen.dart';
import 'screens/branch_list_screen.dart';
import 'screens/home_screen.dart';
import 'services/auth_service.dart';
import 'services/api_service.dart';
import 'services/branch_storage_service.dart';

const Color cupClubCream = Color(0xFFFCF5E9);
const Color cupClubBrown = Color(0xFF7A4A2F);

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: cupClubCream,
      statusBarIconBrightness: Brightness.dark,
      systemNavigationBarColor: cupClubCream,
      systemNavigationBarIconBrightness: Brightness.dark,
    ),
  );

  runApp(const CupClubApp());
}

class CupClubApp extends StatelessWidget {
  const CupClubApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'CupClub',
      theme: ThemeData(
        fontFamily: 'Roboto',
        useMaterial3: true,
        scaffoldBackgroundColor: cupClubCream,
      ),
      home: const StartupScreen(),
    );
  }
}

class StartupScreen extends StatefulWidget {
  const StartupScreen({super.key});

  @override
  State<StartupScreen> createState() => _StartupScreenState();
}

class _StartupScreenState extends State<StartupScreen>
    with SingleTickerProviderStateMixin {
  final AuthService _authService = AuthService();
  final ApiService _apiService = ApiService();
  final BranchStorageService _branchStorage = BranchStorageService();

  static const Duration _minimumSplashDuration = Duration(milliseconds: 2500);

  late Future<Widget> _startupFuture;

  late AnimationController _animationController;
  late Animation<double> _logoScale;
  late Animation<double> _logoOpacity;

  @override
  void initState() {
    super.initState();

    _initializeAnimation();

    _startupFuture = _checkSession();
  }

  // Logo açılış animasyonunu hazırlar.
  void _initializeAnimation() {
    _animationController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1000),
    );

    _logoScale = Tween<double>(begin: 0.78, end: 1.0).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.easeOutBack),
    );

    _logoOpacity = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.easeIn),
    );

    _animationController.forward();
  }

  // Oturum ve kayıtlı şube kontrolü.
  Future<Widget> _checkSession() async {
    final stopwatch = Stopwatch()..start();

    Widget destination;

    final isValid = await _authService.validateToken();

    if (!isValid) {
      destination = const LoginScreen();
    } else {
      final savedBranchId = await _branchStorage.getBranchId();

      if (savedBranchId == null) {
        destination = const BranchListScreen();
      } else {
        final branchId = int.tryParse(savedBranchId);

        if (branchId == null) {
          destination = const BranchListScreen();
        } else {
          final branches = await _apiService.getBranches();

          final matchingBranches = branches.where(
            (branch) => branch.id == branchId,
          );

          if (matchingBranches.isNotEmpty) {
            destination = HomeScreen(selectedBranch: matchingBranches.first);
          } else {
            destination = const BranchListScreen();
          }
        }
      }
    }

    // Açılış ekranının en az 2,5 saniye görünmesini sağlar.
    final remainingDuration = _minimumSplashDuration - stopwatch.elapsed;

    if (remainingDuration > Duration.zero) {
      await Future.delayed(remainingDuration);
    }

    return destination;
  }

  // Bağlantı hatasında tekrar deneme.
  void _retry() {
    setState(() {
      _startupFuture = _checkSession();
    });
  }

  // Animasyonlu CupClub açılış ekranı.
  Widget _buildSplashScreen() {
    return Scaffold(
      backgroundColor: cupClubCream,
      body: Center(
        child: SafeArea(
          child: AnimatedBuilder(
            animation: _animationController,
            builder: (context, child) {
              return Opacity(
                opacity: _logoOpacity.value,
                child: Transform.scale(scale: _logoScale.value, child: child),
              );
            },
            child: Image.asset(
              'assets/images/logo.png',
              width: MediaQuery.of(context).size.width * 0.82,
              height: MediaQuery.of(context).size.width * 0.82,
              fit: BoxFit.contain,
              errorBuilder: (context, error, stackTrace) {
                return const Icon(
                  Icons.local_cafe_rounded,
                  size: 150,
                  color: cupClubBrown,
                );
              },
            ),
          ),
        ),
      ),
    );
  }

  // Bağlantı hata ekranı.
  Widget _buildErrorScreen() {
    return Scaffold(
      backgroundColor: cupClubCream,
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.wifi_off_rounded, color: cupClubBrown, size: 48),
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
                  backgroundColor: cupClubBrown,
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

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }
}
